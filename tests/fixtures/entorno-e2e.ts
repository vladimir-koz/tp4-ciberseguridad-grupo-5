import { fork, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { crearP04E03 } from './e03-p04';

interface EntornoE2E {
  baseURL: string;
  tokenFixtures: string;
  cerrar(): Promise<void>;
}

function esperarPuerto(hijo: ChildProcess): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const plazo = setTimeout(() => terminar(new Error('La API E2E no informó el puerto de escucha.')), 15_000);

    function limpiar(): void {
      clearTimeout(plazo);
      hijo.off('message', mensaje);
      hijo.off('exit', salida);
      hijo.off('error', terminar);
    }

    function terminar(error: Error): void {
      limpiar();
      rechazar(error);
    }

    function salida(): void {
      terminar(new Error('La API E2E se cerró antes de estar disponible.'));
    }

    function mensaje(valor: unknown): void {
      if (typeof valor !== 'object' || !valor || !('tipo' in valor) || valor.tipo !== 'e03:listo'
        || !('puerto' in valor) || typeof valor.puerto !== 'number'
        || !Number.isInteger(valor.puerto) || valor.puerto < 1 || valor.puerto > 65535) return;
      limpiar();
      resolver(valor.puerto);
    }

    hijo.on('message', mensaje);
    hijo.once('exit', salida);
    hijo.once('error', terminar);
  });
}

function cerrarApi(hijo: ChildProcess): Promise<void> {
  if (!hijo.pid || hijo.exitCode !== null || hijo.signalCode !== null) return Promise.resolve();

  return new Promise((resolver, rechazar) => {
    const forzar = setTimeout(() => hijo.kill('SIGKILL'), 5000);
    const confirmar = setTimeout(() => {
      limpiar();
      rechazar(new Error('No se confirmó el cierre de la API E2E.'));
    }, 10_000);

    function errorProceso(): void {
      // El cierre solo queda confirmado mediante exit. Un error de IPC no lo reemplaza.
    }

    function limpiar(): void {
      clearTimeout(forzar);
      clearTimeout(confirmar);
      hijo.off('exit', terminar);
      hijo.off('error', errorProceso);
    }

    function terminar(): void {
      limpiar();
      resolver();
    }

    hijo.once('exit', terminar);
    hijo.on('error', errorProceso);
    if (hijo.connected) hijo.send('e03:cerrar', () => {});
  });
}

export async function iniciarEntornoE2E(): Promise<EntornoE2E> {
  const p04 = await crearP04E03();
  let hijo: ChildProcess | undefined;
  let cierre: Promise<void> | undefined;

  function cerrar(): Promise<void> {
    return cierre ??= (async () => {
      if (hijo) await cerrarApi(hijo);
      p04.cerrar();
    })();
  }

  try {
    const tokenFixtures = randomBytes(32).toString('hex');
    hijo = fork(resolve('src/server.ts'), [], {
      execArgv: ['--import', 'tsx'],
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
      env: {
        ...process.env, NODE_ENV: 'test', TEST_DATABASE_URL: p04.urlOperativa,
        E2E_FIXTURES_TOKEN: tokenFixtures, UPLOADS_DIR: p04.uploads,
      },
    });
    const puerto = await esperarPuerto(hijo);
    const baseURL = `http://127.0.0.1:${puerto}`;
    const salud = await fetch(`${baseURL}/api/salud`, { signal: AbortSignal.timeout(5000) });
    const estado: unknown = await salud.json();
    if (!salud.ok || typeof estado !== 'object' || !estado || !('ok' in estado) || estado.ok !== true) {
      throw new Error('La comprobación de salud de la API E2E falló.');
    }
    return { baseURL, tokenFixtures, cerrar };
  } catch (error) {
    try {
      await cerrar();
    } catch (errorCierre) {
      throw new AggregateError([error, errorCierre], 'Fallaron el arranque y el cierre del entorno E2E.');
    }
    throw error;
  }
}
