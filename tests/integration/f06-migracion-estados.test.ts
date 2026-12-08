import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const MIGRACION_F04 = 'docker/migrations/001-f04-mesas.sql';
const MIGRACION_F06 = 'docker/migrations/002-f06-estados.sql';

function puertoLibre(): Promise<number> {
  return new Promise((resolve, reject) => {
    const servidor = createServer();
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', () => {
      const direccion = servidor.address();
      servidor.close(() => (typeof direccion === 'object' && direccion ? resolve(direccion.port) : reject(new Error('Sin puerto'))));
    });
  });
}

type Psql = (base: string, argumentos: string[]) => { status: number | null; stdout: string; stderr: string };

/**
 * Clúster PostgreSQL descartable con DDL propio: el rol de las pruebas no puede
 * alterar tablas. Escucha solo en 127.0.0.1 con puerto efímero y contraseña
 * SCRAM aleatoria, así funciona igual en Linux y en Windows.
 */
async function enPostgresDescartable(probar: (psql: Psql) => void): Promise<void> {
  const binarios = execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  const temporal = mkdtempSync(join(tmpdir(), 'f06-pg-'));
  const datos = join(temporal, 'datos');
  const clave = randomBytes(24).toString('hex');
  const archivoClave = join(temporal, 'clave');
  writeFileSync(archivoClave, clave, { mode: 0o600 });
  const puerto = String(await puertoLibre());
  const entorno = { ...process.env, PGPASSWORD: clave };
  const ejecutar = (binario: string, argumentos: string[]) =>
    execFileSync(join(binarios, binario), argumentos, { encoding: 'utf8', env: entorno });
  const socket = process.platform === 'win32' ? '' : ` -c unix_socket_directories=${temporal}`;
  let iniciado = false;
  try {
    ejecutar('initdb', ['-D', datos, '-U', 'preparador', `--pwfile=${archivoClave}`, '--auth=scram-sha-256',
      '--no-locale', '--encoding=UTF8']);
    // Sin conectar salidas: en Windows el postgres hijo hereda los pipes y
    // execFileSync no volvería nunca.
    const log = join(temporal, 'postgres.log');
    const inicio = spawnSync(join(binarios, 'pg_ctl'), ['-D', datos, '-l', log, '-w', '-t', '60', 'start',
      '-o', `-c listen_addresses=127.0.0.1 -c port=${puerto}${socket}`], { stdio: 'ignore', env: entorno, timeout: 90_000 });
    iniciado = true;
    if (inicio.status !== 0) {
      const detalle = existsSync(log) ? readFileSync(log, 'utf8').slice(-2000) : 'sin log';
      throw new Error(`No se pudo iniciar el clúster descartable:
${detalle}`);
    }
    probar((base, argumentos) => {
      const r = spawnSync(join(binarios, 'psql'),
        ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', puerto, '-U', 'preparador', '-d', base, ...argumentos],
        { encoding: 'utf8', env: entorno, timeout: 30_000 });
      return { status: r.status, stdout: r.stdout.trim(), stderr: r.stderr };
    });
  } finally {
    try {
      if (iniciado) spawnSync(join(binarios, 'pg_ctl'), ['-D', datos, '-w', 'stop', '-m', 'fast'], { stdio: 'ignore', timeout: 60_000 });
    } finally {
      rmSync(temporal, { recursive: true, force: true });
    }
  }
}

// Solo ASCII: en Windows los argumentos -c de psql viajan en la página de códigos ANSI.
const ventaHistorica = (estados: string[]) => `
  INSERT INTO productos (id, nombre, tipo, precio_base) VALUES (1, 'Producto historico', 'pasteleria', 3);
  INSERT INTO pedidos (id, mesa, estado, total, creado_en)
    SELECT n, '4', estado, 3, '2025-01-01T10:00:00Z'
      FROM unnest(ARRAY[${estados.map((e) => `'${e}'`).join(', ')}]) WITH ORDINALITY AS t(estado, n);
`;

test('F06-CA-06 la migración restringe los estados y se detiene ante valores desconocidos', async () => {
  expect(existsSync(MIGRACION_F06), `Falta la migración versionada ${MIGRACION_F06}`).toBe(true);

  await enPostgresDescartable((psql) => {
    const ok = (base: string, argumentos: string[]) => {
      const r = psql(base, argumentos);
      expect(r.status, r.stderr).toBe(0);
      return r.stdout;
    };
    for (const [base, estados] of [
      ['solo_conocidos', ['abierto', 'preparando', 'listo', 'entregado', 'cancelado']],
      ['con_desconocido', ['abierto', 'en_espera']],
    ] as const) {
      ok('postgres', ['-c', `CREATE DATABASE ${base}`]);
      ok(base, ['-f', 'docker/initdb/01-esquema.sql']);
      ok(base, ['-c', ventaHistorica([...estados])]);
      ok(base, ['-f', MIGRACION_F04]);
    }

    // Base con estados conocidos: la migración aplica la restricción y se registra.
    ok('solo_conocidos', ['-f', MIGRACION_F06]);
    expect(ok('solo_conocidos', ['-c', "SELECT count(*) FROM pg_constraint WHERE conname = 'pedidos_estado_valido'"])).toBe('1');
    expect(ok('solo_conocidos', ['-c', "SELECT count(*) FROM migraciones_origen WHERE version = '002-f06-estados'"])).toBe('1');
    const fueraDelMapa = psql('solo_conocidos', ['-c', "INSERT INTO pedidos (estado, total) VALUES ('en_espera', 1)"]);
    expect(fueraDelMapa.status).not.toBe(0);
    expect(fueraDelMapa.stderr).toContain('pedidos_estado_valido');

    // Base con un estado desconocido: la migración se detiene sin cambiar datos.
    const antes = ok('con_desconocido', ['-c', 'SELECT id, estado FROM pedidos ORDER BY id']);
    const rechazo = psql('con_desconocido', ['-f', MIGRACION_F06]);
    expect(rechazo.status).not.toBe(0);
    expect(rechazo.stderr).toContain('F06');
    expect(rechazo.stderr, 'El error informa la cantidad, no los datos').not.toContain('en_espera');
    expect(ok('con_desconocido', ['-c', 'SELECT id, estado FROM pedidos ORDER BY id'])).toBe(antes);
    expect(ok('con_desconocido', ['-c', "SELECT count(*) FROM pg_constraint WHERE conname = 'pedidos_estado_valido'"])).toBe('0');
    expect(ok('con_desconocido', ['-c', "SELECT count(*) FROM migraciones_origen WHERE version = '002-f06-estados'"])).toBe('0');
  });
}, 180_000);
