import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import * as sesion from '../../src/middleware/sesion';

vi.mock(import('../../src/config'), () => ({ default: { nodeEnv: 'test' } } as typeof import('../../src/config')));

const minuto = 60_000;
const inicio = Date.UTC(2026, 11, 8, 12);
const usuario = { id: 71, username: 'fixture', rol: 'cliente' as const, nombre: null };

function guardar(idUsuario = usuario.id) {
  const sid = randomUUID();
  sesion.sesiones.set(sid, {
    usuario: { ...usuario, id: idUsuario },
    creadaEn: inicio,
    expiraEn: inicio + 30 * minuto,
  });
  return { sid, req: { headers: { cookie: `sid=${sid}` } } as Request };
}

afterEach(() => {
  vi.restoreAllMocks();
  sesion.sesiones.clear();
});

test('F08-CA-03 vence a los 30 minutos sin actividad y deja intacta otra sesión', () => {
  const reloj = vi.spyOn(Date, 'now').mockReturnValue(inicio);
  const primera = guardar();
  const segunda = guardar(72);

  reloj.mockReturnValue(inicio + 30 * minuto - 1);
  expect(sesion.obtenerSesion(segunda.req)?.usuario.id).toBe(72);
  reloj.mockReturnValue(inicio + 30 * minuto);
  expect(sesion.obtenerSesion(primera.req)).toBeNull();
  expect(sesion.sesiones.has(primera.sid)).toBe(false);
  expect(sesion.obtenerSesion(segunda.req)?.usuario.id).toBe(72);
});

test('F08-CA-03 la actividad renueva inactividad sin superar las ocho horas', () => {
  const reloj = vi.spyOn(Date, 'now').mockReturnValue(inicio);
  const { sid, req } = guardar();
  for (let transcurrido = 20; transcurrido < 480; transcurrido += 20) {
    reloj.mockReturnValue(inicio + transcurrido * minuto);
    expect(sesion.obtenerSesion(req)?.usuario.id).toBe(usuario.id);
  }
  reloj.mockReturnValue(inicio + 480 * minuto - 1);
  expect(sesion.obtenerSesion(req)?.expiraEn).toBe(inicio + 480 * minuto);
  reloj.mockReturnValue(inicio + 480 * minuto);
  expect(sesion.obtenerSesion(req)).toBeNull();
  expect(sesion.sesiones.has(sid)).toBe(false);
});

test('F08-CA-09 revoca las sesiones del usuario objetivo y puede repetirse', () => {
  vi.spyOn(Date, 'now').mockReturnValue(inicio);
  const primera = guardar();
  const segunda = guardar();
  const ajena = guardar(72);
  const { revocarSesionesDeUsuario } = sesion as { revocarSesionesDeUsuario?: (id: number) => void };
  expect(revocarSesionesDeUsuario, 'Falta la frontera interna de revocación de F08.').toBeTypeOf('function');
  revocarSesionesDeUsuario?.(usuario.id);
  revocarSesionesDeUsuario?.(usuario.id);

  expect(sesion.obtenerSesion(primera.req)).toBeNull();
  expect(sesion.obtenerSesion(segunda.req)).toBeNull();
  expect(sesion.obtenerSesion(ajena.req)?.usuario.id).toBe(72);
});
