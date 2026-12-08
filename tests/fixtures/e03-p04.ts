import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from 'pg';

function puertoLibre(): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const sonda = createServer();
    sonda.once('error', rechazar);
    sonda.listen(0, '127.0.0.1', () => {
      const direccion = sonda.address();
      sonda.close(error => {
        if (error || !direccion || typeof direccion === 'string') {
          rechazar(error ?? new Error('El banco E03 no pudo reservar un puerto efímero.'));
          return;
        }
        resolver(direccion.port);
      });
    });
  });
}

export interface P04E03 {
  directorio: string;
  urlOperativa: string;
  uploads: string;
  conectar(rol?: 'operativo' | 'preparador'): Promise<Client>;
  cerrar(): void;
}

/** Prepara exclusivamente un clúster propiedad de esta prueba, siguiendo el banco nativo de F06. */
export async function crearP04E03(): Promise<P04E03> {
  const binarios = execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  const ejecutable = (nombre: string) => join(binarios, process.platform === 'win32' ? nombre + '.exe' : nombre);
  if (!/PostgreSQL\) 16\./.test(execFileSync(ejecutable('initdb'), ['--version'], { encoding: 'utf8' }))) {
    throw new Error('El banco E03 requiere binarios nativos PostgreSQL 16.');
  }

  let puerto = await puertoLibre();
  const directorio = mkdtempSync(join(tmpdir(), 'origen-e03-'));
  const datos = join(directorio, 'datos');
  const uploads = join(directorio, 'uploads');
  const archivoClave = join(directorio, 'clave-initdb');
  const claveAdmin = randomBytes(24).toString('hex');
  const claveApp = randomBytes(24).toString('hex');
  const urlOperativa = () => `postgresql://origen_test_app:${claveApp}@127.0.0.1:${puerto}/origen_test`;
  let cerrado = false;

  function cerrar(): void {
    if (cerrado) return;
    if (existsSync(join(datos, 'postmaster.pid'))) {
      const cierre = spawnSync(ejecutable('pg_ctl'), ['-D', datos, '-w', 'stop', '-m', 'fast'], {
        stdio: 'ignore', timeout: 60_000,
      });
      if (cierre.status !== 0 || existsSync(join(datos, 'postmaster.pid'))) {
        throw new Error(`No se confirmó el cierre del PostgreSQL descartable de E03 en ${directorio}.`);
      }
    }
    rmSync(directorio, { recursive: true, force: true });
    cerrado = true;
  }

  async function conectar(rol: 'operativo' | 'preparador' = 'operativo') {
    const cliente = rol === 'operativo'
      ? new Client({ connectionString: urlOperativa(), connectionTimeoutMillis: 5000 })
      : new Client({ host: '127.0.0.1', port: puerto, database: 'origen_test', user: 'preparador',
        password: claveAdmin, connectionTimeoutMillis: 5000 });
    await cliente.connect();
    return cliente;
  }

  try {
    mkdirSync(uploads);
    writeFileSync(archivoClave, claveAdmin, { mode: 0o600 });
    try {
      execFileSync(ejecutable('initdb'), ['-D', datos, '-U', 'preparador', `--pwfile=${archivoClave}`,
        '--auth=scram-sha-256', '--no-locale', '--encoding=UTF8'], { stdio: 'ignore', timeout: 60_000 });
    } finally {
      rmSync(archivoClave, { force: true });
    }
    const socket = process.platform === 'win32' ? '' : ' -c unix_socket_directories=';
    for (let intento = 1; intento <= 3; intento++) {
      const log = join(directorio, `postgres-${intento}.log`);
      const inicio = spawnSync(ejecutable('pg_ctl'), ['-D', datos, '-l', log,
        '-w', '-t', '30', 'start', '-o', `-c listen_addresses=127.0.0.1 -c port=${puerto}${socket}`], {
        stdio: 'ignore', timeout: 60_000, env: { ...process.env, LC_ALL: 'C' },
      });
      if (inicio.status === 0) break;
      const puertoOcupado = existsSync(log) && readFileSync(log, 'utf8').includes('Address already in use');
      if (!puertoOcupado || intento === 3 || existsSync(join(datos, 'postmaster.pid'))) {
        throw new Error('No inició el PostgreSQL descartable de E03.');
      }
      puerto = await puertoLibre();
    }
    const preparar = spawnSync(ejecutable('psql'), ['-X', '-q', '-v', 'ON_ERROR_STOP=1',
      '-h', '127.0.0.1', '-p', String(puerto), '-U', 'preparador', '-d', 'postgres',
      '-f', resolve('tests/db/preparar.sql')], {
      env: { ...process.env, PGPASSWORD: claveAdmin, ORIGEN_TEST_DB_PASSWORD: claveApp },
      encoding: 'utf8', timeout: 30_000,
    });
    if (preparar.status !== 0) {
      const detalle = preparar.stderr?.replaceAll(claveAdmin, '[oculto]').replaceAll(claveApp, '[oculto]');
      throw new Error(`Falló preparar.sql en el clúster E03: ${detalle ?? 'sin diagnóstico'}`);
    }
    const cliente = await conectar();
    try {
      const { rows } = await cliente.query<{ apto: boolean }>(`
        SELECT current_database() = 'origen_test'
           AND current_user = 'origen_test_app' AND current_user = session_user
           AND inet_server_addr() = '127.0.0.1'::inet AND inet_server_port() = $1
           AND current_setting('server_version_num')::int BETWEEN 160000 AND 169999
           AND shobj_description(oid, 'pg_database') = 'cafeteria-origen:testing'
           AND NOT has_schema_privilege('public', 'CREATE')
           AND NOT has_database_privilege(current_database(), 'CREATE')
           AND has_table_privilege('public.mesas', 'SELECT')
           AND NOT has_table_privilege('public.mesas', 'INSERT, UPDATE, DELETE, TRUNCATE')
           AND EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'public.pedidos'::regclass
                        AND conname = 'pedidos_estado_valido' AND convalidated)
           AND EXISTS (SELECT FROM public.mesas WHERE id = 199 AND numero = 99 AND NOT habilitada) AS apto
        FROM pg_database WHERE datname = current_database()
      `, [puerto]);
      if (rows[0]?.apto !== true) throw new Error('El clúster recién creado no cumple las precondiciones P04 de E03.');
    } finally {
      await cliente.end();
    }
    return { directorio, urlOperativa: urlOperativa(), uploads, conectar, cerrar };
  } catch (error) {
    cerrar();
    throw error;
  }
}
