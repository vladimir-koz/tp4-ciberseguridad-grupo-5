import { execFileSync, spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

function migracionVersionada() {
  const candidatos = [...globSync('docker/**/*.sql'), ...globSync('migrations/**/*.sql')]
    .filter(ruta => !ruta.startsWith('docker/initdb/') && /\d/.test(ruta.split('/').at(-1) ?? ''))
    .filter(ruta => {
      const sql = readFileSync(ruta, 'utf8');
      return /ALTER\s+TABLE\s+(?:public\.)?pedidos\b/i.test(sql) && /\bmesa_id\b/i.test(sql);
    });
  expect(candidatos, 'Falta una migración SQL versionada de mesa_id para volúmenes TP4 existentes').toHaveLength(1);
  return candidatos[0];
}

function enPostgresDescartable(probar: (p04: {
  sql: (texto: string, rol?: string) => string;
  aplicar: (ruta: string) => SpawnSyncReturns<string>;
}) => void) {
  const binarios = execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  const temporal = mkdtempSync(join(tmpdir(), 'f04-pg-'));
  const datos = join(temporal, 'datos');
  const preparar = (binario: string, argumentos: string[]) =>
    execFileSync(join(binarios, binario), argumentos, { encoding: 'utf8' });
  const opciones = (rol: string) => ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', temporal, '-U', rol, '-d', 'postgres'];
  const sql = (texto: string, rol = 'preparador') => preparar('psql', [...opciones(rol), '-c', texto]).trim();
  let iniciado = false;
  try {
    // Socket privado y sin TCP. La cuenta DDL solo existe en este clúster descartable.
    preparar('initdb', ['-D', datos, '-U', 'preparador', '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8']);
    preparar('pg_ctl', ['-D', datos, '-l', join(temporal, 'postgres.log'), '-w', 'start',
      '-o', `-c listen_addresses='' -c unix_socket_directories=${temporal}`]);
    iniciado = true;
    expect(sql("SELECT current_user = 'preparador' AND inet_server_addr() IS NULL AND current_setting('server_version_num')::int BETWEEN 160000 AND 169999")).toBe('t');
    preparar('psql', [...opciones('preparador'), '-f', 'docker/initdb/01-esquema.sql']);
    sql(`CREATE ROLE origen_app LOGIN; CREATE ROLE origen_test_app LOGIN;
      GRANT USAGE ON SCHEMA public TO origen_app, origen_test_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON pedidos, pedido_items, productos TO origen_app, origen_test_app;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO origen_app, origen_test_app;`);
    probar({ sql, aplicar: ruta => spawnSync(join(binarios, 'psql'), [...opciones('preparador'), '-f', ruta], { encoding: 'utf8', timeout: 20_000 }) });
  } finally {
    try {
      if (iniciado) preparar('pg_ctl', ['-D', datos, '-w', 'stop', '-m', 'fast']);
    } finally {
      rmSync(temporal, { recursive: true, force: true });
    }
  }
}

const ventaHistorica = `
  INSERT INTO productos (id, nombre, tipo, precio_base) VALUES (1, 'Producto histórico', 'pasteleria', 3);
  INSERT INTO pedidos (id, mesa, estado, total, creado_en) VALUES
    (1, '4', 'abierto', 42, '2025-01-01T10:00:00Z'),
    (2, '04', 'listo', 0, '2025-01-01T11:00:00Z'),
    (3, NULL, 'entregado', 0, '2025-01-01T12:00:00Z');
  INSERT INTO pedido_items (id, pedido_id, producto_id, cantidad, precio_unitario)
    SELECT id, 1, 1, 1, 2 FROM generate_series(1, 21) AS id;
`;

const cabecerasOriginales = 'SELECT id, mesa, estado, total, creado_en FROM pedidos ORDER BY id';
const itemsOriginales = 'SELECT * FROM pedido_items ORDER BY id';

test('F04-CA-08 migra un TP4 poblado con permisos mínimos y conserva el legado', () => {
  const migracion = migracionVersionada();
  enPostgresDescartable(({ sql, aplicar }) => {
    sql(ventaHistorica);
    const pedidosAntes = sql(cabecerasOriginales);
    const itemsAntes = sql(itemsOriginales);
    const resultado = aplicar(migracion);
    expect(resultado.error).toBeUndefined();
    expect(resultado.status, resultado.stderr).toBe(0);
    expect(sql(cabecerasOriginales)).toBe(pedidosAntes);
    expect(sql(itemsOriginales)).toBe(itemsAntes);
    expect(sql('SELECT COUNT(*) FROM pedido_items WHERE pedido_id = 1')).toBe('21');
    expect(sql("SELECT is_nullable FROM information_schema.columns WHERE table_name = 'pedidos' AND column_name = 'mesa_id'")).toBe('YES');
    expect(sql("SELECT is_nullable FROM information_schema.columns WHERE table_name = 'pedidos' AND column_name = 'creado_en'")).toBe('NO');
    expect(sql(`SELECT EXISTS (
      SELECT FROM pg_constraint WHERE conrelid = 'pedidos'::regclass AND confrelid = 'mesas'::regclass
      AND contype = 'f' AND pg_get_constraintdef(oid) LIKE 'FOREIGN KEY (mesa_id)%'
    ) AND EXISTS (
      SELECT FROM pg_indexes WHERE tablename = 'pedidos' AND indexdef LIKE '%(mesa_id)%'
    )`)).toBe('t');
    expect(sql('SELECT m.numero FROM pedidos p JOIN mesas m ON m.id = p.mesa_id ORDER BY p.id')).toBe('4');
    expect(sql('SELECT id FROM pedidos WHERE mesa_id IS NULL AND NOT retiro_confirmado ORDER BY id')).toBe('2\n3');
    expect(sql(`SELECT
      has_table_privilege(current_user, 'mesas', 'SELECT')
      AND NOT has_table_privilege(current_user, 'mesas', 'INSERT,UPDATE,DELETE')
      AND NOT has_schema_privilege(current_user, 'public', 'CREATE')
      AND has_table_privilege(current_user, 'pedidos', 'INSERT')
      AND has_table_privilege(current_user, 'pedido_items', 'INSERT')`, 'origen_app')).toBe('t');
  });
}, 60_000);

test('F04-CA-12 informa incompatibilidades históricas y bloquea el refuerzo de fecha', () => {
  const migracion = migracionVersionada();
  enPostgresDescartable(({ sql, aplicar }) => {
    sql(ventaHistorica);
    sql(`INSERT INTO pedidos (id, mesa, cliente, estado, total, creado_en) VALUES
      (4, 'texto-reservado-fixture', 'contacto-reservado-fixture', 'desconocido', 1.25, NULL),
      (5, NULL, NULL, 'abierto', 2147483648, 'infinity');
      INSERT INTO pedido_items (id, pedido_id, producto_id, cantidad, precio_unitario) VALUES
      (22, 4, 1, 1, 1.25), (23, 5, 1, 100, 99000000);`);
    const pedidosAntes = sql(cabecerasOriginales);
    const itemsAntes = sql(itemsOriginales);
    const resultado = aplicar(migracion);
    expect(resultado.error).toBeUndefined();
    expect(resultado.status).not.toBe(0);
    const diagnostico = resultado.stdout + resultado.stderr;
    expect(diagnostico).toMatch(/fecha|creado_en/i);
    expect(diagnostico).toMatch(/\btotal\b/i);
    expect(diagnostico).toMatch(/subtotal/i);
    expect(diagnostico).toMatch(/estado/i);
    expect(diagnostico).toMatch(/mesa/i);
    expect(diagnostico).not.toMatch(/texto-reservado-fixture|contacto-reservado-fixture/);
    expect(sql(cabecerasOriginales)).toBe(pedidosAntes);
    expect(sql(itemsOriginales)).toBe(itemsAntes);
    expect(sql("SELECT to_regclass('public.mesas') IS NULL")).toBe('t');
    expect(sql("SELECT is_nullable FROM information_schema.columns WHERE table_name = 'pedidos' AND column_name = 'creado_en'")).toBe('YES');
  });
}, 60_000);
