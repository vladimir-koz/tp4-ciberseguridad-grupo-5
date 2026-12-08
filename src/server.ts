import { once } from 'node:events';
import { createServer } from 'node:http';
import { crearAplicacion } from './app';
import config from './config';
import { pool } from './db';
import { inicializarBase } from './inicializar';
import { cerrarLimitadorLogin } from './services/limite-intentos-login';
import { tokenFixturesValido, verificarDestinoE03 } from './services/preparacion-e2e';

export async function arrancar(): Promise<void> {
  const token = config.tokenFixturesE2E;
  const perfilE2E = config.nodeEnv === 'test' && token !== undefined;
  let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
  try {
    if (perfilE2E) {
      if (!tokenFixturesValido(token)) throw new Error('La credencial de preparación E2E no es válida.');
      const cliente = await pool.connect();
      try {
        await verificarDestinoE03(cliente);
      } finally {
        cliente.release();
      }
    } else {
      try {
        await inicializarBase();
        console.log('[origen] datos iniciales verificados en la base de datos');
      } catch (error) {
        console.error('[origen] no se pudieron cargar los datos iniciales:', (error as Error).message);
      }
    }
    aplicacion = await crearAplicacion();
  } catch (error) {
    cerrarLimitadorLogin();
    await pool.end();
    throw error;
  }

  const servidor = createServer(aplicacion.app);
  let cierre: Promise<void> | undefined;

  async function cerrarRecursos(): Promise<void> {
    try {
      if (servidor.listening) {
        await new Promise<void>((resolve, reject) => {
          servidor.close((error) => error ? reject(error) : resolve());
        });
      }
    } finally {
      try {
        await aplicacion.cerrar();
      } finally {
        cerrarLimitadorLogin();
        await pool.end();
      }
    }
  }

  function quitarManejadores(): void {
    process.off('SIGTERM', detener);
    process.off('SIGINT', detener);
    if (perfilE2E) {
      process.off('message', atenderLanzador);
      process.off('disconnect', detener);
      if (process.connected) process.disconnect?.();
    }
  }

  function cerrar(): Promise<void> {
    return cierre ??= cerrarRecursos().finally(quitarManejadores);
  }

  function detener(): void {
    void cerrar().catch((error: unknown) => {
      console.error('[origen] error al cerrar el servidor:', error);
      process.exitCode = 1;
    });
  }

  function atenderLanzador(mensaje: unknown): void {
    if (mensaje === 'e03:cerrar') detener();
  }

  if (perfilE2E && process.connected) {
    process.on('message', atenderLanzador);
    process.once('disconnect', detener);
  }
  process.on('SIGTERM', detener);
  process.on('SIGINT', detener);
  try {
    const escuchando = once(servidor, 'listening');
    if (perfilE2E) servidor.listen(0, '127.0.0.1');
    else servidor.listen(config.port);
    await escuchando;
  } catch (error) {
    await cerrar();
    throw error;
  }

  const direccion = servidor.address();
  const puertoReal = typeof direccion === 'object' && direccion ? direccion.port : config.port;
  if (perfilE2E && process.connected) {
    process.send?.({ tipo: 'e03:listo', puerto: puertoReal }, error => {
      if (error) detener();
    });
  }
  const puertoHost = perfilE2E ? puertoReal : process.env.APP_PORT || puertoReal;
  console.log(`[origen] Cafetería Origen escuchando en http://localhost:${puertoHost}`);
  console.log(`[origen] panel de administración: http://localhost:${puertoHost}/admin.html`);
}

if (require.main === module) {
  void arrancar().catch((error: unknown) => {
    console.error('[origen] error al iniciar el servidor:', error);
    process.exitCode = 1;
  });
}
