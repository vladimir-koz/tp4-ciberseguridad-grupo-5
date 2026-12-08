import { once } from 'node:events';
import { createServer } from 'node:http';
import { crearAplicacion } from './app';
import config from './config';
import { pool } from './db';
import { inicializarBase } from './inicializar';
import { cerrarLimitadorLogin } from './services/limite-intentos-login';

export async function arrancar(): Promise<void> {
  try {
    await inicializarBase();
    console.log('[origen] datos iniciales verificados en la base de datos');
  } catch (err) {
    console.error('[origen] no se pudieron cargar los datos iniciales:', (err as Error).message);
  }

  let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
  try {
    aplicacion = await crearAplicacion();
  } catch (error) {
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

  process.on('SIGTERM', detener);
  process.on('SIGINT', detener);
  try {
    const escuchando = once(servidor, 'listening');
    servidor.listen(config.port);
    await escuchando;
  } catch (error) {
    await cerrar();
    throw error;
  }

  const direccion = servidor.address();
  const puertoHost = process.env.APP_PORT || (typeof direccion === 'object' && direccion?.port) || config.port;
  console.log(`[origen] Cafetería Origen escuchando en http://localhost:${puertoHost}`);
  console.log(`[origen] panel de administración: http://localhost:${puertoHost}/admin.html`);
}

if (require.main === module) {
  void arrancar().catch((error: unknown) => {
    console.error('[origen] error al iniciar el servidor:', error);
    process.exitCode = 1;
  });
}
