import { execFile, type ExecFileException } from 'child_process';

export const DESTINOS_PERMITIDOS = ['db', 'localhost', '127.0.0.1'] as const;
type Destino = typeof DESTINOS_PERMITIDOS[number];

export const MENSAJE_DESTINO_INVALIDO = 'Servidor no permitido. Elegí uno de la lista de servidores habilitados.';

export function normalizarDestino(host: string): Destino | undefined {
  const normalizado = host.trim().toLowerCase();
  return DESTINOS_PERMITIDOS.find(permitido => permitido === normalizado);
}

export function diagnosticarConexion(destino: Destino, ejecutar = execFile) {
  const argumentos = ['-c', '3', '-W', '2', destino];
  return new Promise<{ comando: string; salida: string; detalle: string; error: ExecFileException | null }>((resolver) => {
    ejecutar('ping', argumentos, { shell: false, timeout: 10_000, maxBuffer: 64 * 1024 }, (error, salida, detalle) => {
      resolver({ comando: ['ping', ...argumentos].join(' '), salida, detalle, error });
    });
  });
}

export async function probarConexion(destino: Destino): Promise<boolean> {
  const { error } = await diagnosticarConexion(destino);
  if (!error) return true;
  if (error.code === 1 || (error.killed && error.code == null)) return false;
  throw new Error('No se pudo ejecutar la comprobación de conectividad.');
}
