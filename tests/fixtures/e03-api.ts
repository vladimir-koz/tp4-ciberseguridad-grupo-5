import { fork } from 'node:child_process';
import { resolve } from 'node:path';
import type { P04E03 } from './e03-p04';

type Arranque = { baseURL: string; hostSolicitado: string | null } | { salida: number | null };

export function iniciarApiE03(p04: P04E03, token?: string) {
  const entorno = {
    ...process.env, NODE_ENV: 'test', TEST_DATABASE_URL: p04.urlOperativa, UPLOADS_DIR: p04.uploads,
    PORT: '0', E2E_FIXTURES_TOKEN: token,
  };

  const hijo = fork(resolve('src/server.ts'), [], {
    cwd: process.cwd(), env: entorno, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    execArgv: ['--import', 'tsx', '--require', resolve('tests/fixtures/e03-observar-escucha.cjs')],
  });
  const salida = new Promise<number | null>((resolver) => {
    hijo.once('exit', resolver);
    hijo.once('error', () => resolver(null));
  });
  const arranque = new Promise<Arranque>((resolver, rechazar) => {
    const limite = setTimeout(() => rechazar(new Error('El servidor E03 de prueba no informó su estado.')), 15_000);
    hijo.on('message', (mensaje: unknown) => {
      if (typeof mensaje !== 'object' || mensaje === null || !('observacionE03' in mensaje)
        || !('puerto' in mensaje) || !('host' in mensaje) || typeof mensaje.puerto !== 'number') return;
      clearTimeout(limite);
      resolver({ baseURL: `http://127.0.0.1:${mensaje.puerto}`,
        hostSolicitado: typeof mensaje.host === 'string' ? mensaje.host : null });
    });
    void salida.then(codigo => { clearTimeout(limite); resolver({ salida: codigo }); });
  });

  async function cerrar() {
    if (hijo.exitCode === null && hijo.signalCode === null && hijo.connected) {
      hijo.send('cerrar-banco-red-e03', () => {});
    }
    const limite = setTimeout(() => hijo.kill(), 5000);
    try {
      await salida;
    } finally {
      clearTimeout(limite);
    }
  }
  return { arranque, cerrar };
}
