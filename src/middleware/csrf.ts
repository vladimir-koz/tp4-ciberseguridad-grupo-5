/** Token HMAC de imágenes emitido por GraphQL y ligado a la cookie de sesión. */

import crypto from 'crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';

import config from '../config';
import { identificadorEfectivo, leerCookies } from './sesion';

const COOKIE_CSRF = 'csrf';
const FORMATO_SEMILLA = /^[a-f0-9]{64}$/;
const semillasPorPeticion = new WeakMap<Request, string>();
const COOKIE_CSRF_OPCIONES: CookieOptions = {
  path: '/',
  httpOnly: true,
  sameSite: 'strict',
  secure: config.nodeEnv === 'production',
};

const ERROR_CSRF = { error: 'Token anti-CSRF inválido o ausente.', codigo: 'csrf_invalido' };
const ERROR_ORIGEN = { error: 'Origen de la petición no permitido.', codigo: 'origen_invalido' };

/** Calcula el token esperado para una semilla y una sesión. */
function firmar(semilla: string, sid: string): string {
  return crypto
    .createHmac('sha256', config.sessionSecret)
    .update(`${semilla}.${sid}`)
    .digest('hex');
}

/** Compara dos tokens en tiempo constante (no filtra cuántos caracteres coinciden). */
function tokensIguales(recibido: string, esperado: string): boolean {
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Toma el token de la cabecera o del cuerpo. */
function tokenRecibido(req: Request): string | null {
  const cabecera = req.get('x-csrf-token');
  if (cabecera) return cabecera;

  const cuerpo = req.body as { _csrf?: unknown } | undefined;
  if (cuerpo && typeof cuerpo._csrf === 'string') return cuerpo._csrf;


  return null;
}

/** true si la cabecera Origin (cuando viene) corresponde al propio sitio. */
function origenPermitido(req: Request): boolean {
  const origen = req.get('origin');
  if (!origen) return true;
  try {
    return new URL(origen).host === req.get('host');
  } catch {
    return false; // incluye Origin: null (páginas locales, iframes sandbox)
  }
}

export function tokenCsrfParaSesion(req: Request, res: Response): string {
  let semilla = semillasPorPeticion.get(req) ?? leerCookies(req)[COOKIE_CSRF];

  if (!semilla || !FORMATO_SEMILLA.test(semilla)) {
    semilla = crypto.randomBytes(32).toString('hex');
    res.cookie(COOKIE_CSRF, semilla, COOKIE_CSRF_OPCIONES);
  }
  semillasPorPeticion.set(req, semilla);

  res.set('Cache-Control', 'no-store');
  return firmar(semilla, identificadorEfectivo(req) ?? '');
}

/** Verifica origen y token de una subida de imagen. */
export function verificarCsrf(req: Request, res: Response, next: NextFunction): void {
  if (!origenPermitido(req)) {
    res.status(403).json(ERROR_ORIGEN);
    return;
  }

  const cookies = leerCookies(req);
  const semilla = cookies[COOKIE_CSRF];
  const token = tokenRecibido(req);

  if (
    !semilla ||
    !FORMATO_SEMILLA.test(semilla) ||
    !token ||
    !tokensIguales(token, firmar(semilla, cookies.sid || ''))
  ) {
    res.status(403).json(ERROR_CSRF);
    return;
  }

  // El token ya cumplió su función: no se pasa a la lógica de negocio.
  if (req.body && typeof req.body === 'object') delete (req.body as { _csrf?: unknown })._csrf;

  next();
}
