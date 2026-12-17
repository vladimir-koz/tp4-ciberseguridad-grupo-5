import { isIP } from 'node:net';

const MAXIMO_FALLOS = 5;
const VENTANA_MS = 15 * 60 * 1000;
export const MENSAJE_LIMITE_LOGIN = 'Demasiados intentos fallidos. Probá de nuevo en unos minutos.';

export interface CuotaLogin {
  limite: number;
  restantes: number;
  segundosVentana: number;
  segundosReinicio: number;
}

type ResultadoLogin<T> = { resultado: 'exito' | 'fallo'; valor: T };
export type IntentoLogin<T> = (cuota: CuotaLogin) => Promise<ResultadoLogin<T>>;
type DecisionLogin<T> =
  | { estado: 'admitido'; valor: T; cuota: CuotaLogin }
  | { estado: 'bloqueado'; cuota: CuotaLogin };

interface Presupuesto {
  fallos: number;
  pendientes: number;
  venceEn: number | null;
}

function vencerVentana(presupuesto: Presupuesto, ahora: number): void {
  if (presupuesto.venceEn !== null && presupuesto.venceEn <= ahora) {
    presupuesto.venceEn = null;
    presupuesto.fallos = 0;
  }
}

function consultarCuota(presupuesto: Presupuesto, ahora: number): CuotaLogin {
  return {
    limite: MAXIMO_FALLOS,
    restantes: MAXIMO_FALLOS - presupuesto.fallos - presupuesto.pendientes,
    segundosVentana: VENTANA_MS / 1000,
    segundosReinicio: Math.ceil(((presupuesto.venceEn ?? ahora) - ahora) / 1000),
  };
}

export function crearLimitadorLogin({ ahora = Date.now }: { ahora?: () => number } = {}) {
  const porIp = new Map<string, Presupuesto>();
  let limpieza: NodeJS.Timeout | undefined;
  let cerrado = false;

  function cancelarLimpieza(): void {
    clearInterval(limpieza);
    limpieza = undefined;
  }

  function limpiarVencidas(): void {
    const instante = ahora();
    for (const [ip, presupuesto] of porIp) {
      vencerVentana(presupuesto, instante);
      if (presupuesto.venceEn === null && presupuesto.pendientes === 0) porIp.delete(ip);
    }
    if (porIp.size === 0) cancelarLimpieza();
  }

  async function rateLimitLogin<T>(ip: string | undefined, intento: IntentoLogin<T>): Promise<DecisionLogin<T>> {
    if (cerrado) throw new Error('El limitador de login está cerrado.');
    if (!ip || !isIP(ip)) throw new Error('El intento de login no tiene una IP válida.');

    const instante = ahora();
    let presupuesto = porIp.get(ip);
    if (!presupuesto) {
      presupuesto = { fallos: 0, pendientes: 0, venceEn: null };
      porIp.set(ip, presupuesto);
      if (!limpieza) {
        limpieza = setInterval(limpiarVencidas, VENTANA_MS);
        limpieza.unref();
      }
    }
    vencerVentana(presupuesto, instante);
    if (presupuesto.fallos + presupuesto.pendientes >= MAXIMO_FALLOS) {
      return { estado: 'bloqueado', cuota: consultarCuota(presupuesto, instante) };
    }

    // La reserva se completa antes de invocar el callback o ceder al event loop.
    presupuesto.venceEn ??= instante + VENTANA_MS;
    presupuesto.pendientes++;
    const cuota = consultarCuota(presupuesto, instante);
    let fallo = true;
    try {
      const resultado = await intento(cuota);
      fallo = resultado.resultado === 'fallo';
      return { estado: 'admitido', valor: resultado.valor, cuota };
    } finally {
      const finalizacion = ahora();
      vencerVentana(presupuesto, finalizacion);
      presupuesto.pendientes--;
      if (fallo) {
        presupuesto.venceEn ??= finalizacion + VENTANA_MS;
        presupuesto.fallos++;
      }
    }
  }

  function cerrar(): void {
    cerrado = true;
    cancelarLimpieza();
    porIp.clear();
  }

  return { rateLimitLogin, cerrar, cantidadDeEntradas: () => porIp.size };
}

const limitadorLogin = crearLimitadorLogin();
export const { rateLimitLogin, cerrar: cerrarLimitadorLogin } = limitadorLogin;
