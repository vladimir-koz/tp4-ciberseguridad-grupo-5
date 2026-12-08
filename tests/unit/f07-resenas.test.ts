import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { ZodType } from 'zod';

async function esquema() {
  expect(existsSync('src/graphql/validaciones/resenas.ts'), 'Falta el validador Zod de reseñas de F07.').toBe(true);
  const ruta = '../../src/graphql/validaciones/resenas';
  const { esquemaResena } = await import(ruta) as { esquemaResena: ZodType };
  expect(esquemaResena?.safeParse).toBeTypeOf('function');
  return esquemaResena;
}

test.each([
  { caso: 'un punto de código y puntaje 1', texto: '☕', puntaje: 1 },
  { caso: '500 caracteres y puntaje 5', texto: 'a'.repeat(500), puntaje: 5 },
  { caso: '500 caracteres suplementarios', texto: '😀'.repeat(500), puntaje: 3 },
  { caso: 'espacios que cuentan y se conservan', texto: ' ' + 'a'.repeat(498) + ' ', puntaje: 4 },
  { caso: 'combinaciones Unicode sin normalizar', texto: '  Cafe\u0301 <em>reseña</em>  ', puntaje: 2 },
])('F07-CA-03 acepta $caso y preserva el texto', async ({ texto, puntaje }) => {
  const entrada = { texto, puntaje };
  expect((await esquema()).safeParse(entrada)).toEqual({ success: true, data: entrada });
});

test.each([
  { caso: 'texto vacío', texto: '', puntaje: 3 },
  { caso: 'solo blancos', texto: ' \t\n\u00a0', puntaje: 3 },
  { caso: '501 caracteres', texto: 'a'.repeat(501), puntaje: 3 },
  { caso: '501 caracteres suplementarios', texto: '😀'.repeat(501), puntaje: 3 },
  { caso: '501 incluyendo espacios', texto: ' ' + 'a'.repeat(499) + ' ', puntaje: 3 },
  { caso: 'U+0000', texto: 'café\u0000', puntaje: 3 },
  { caso: 'sustituto alto sin pareja', texto: 'café\ud800', puntaje: 3 },
  { caso: 'sustituto bajo sin pareja', texto: 'café\udc00', puntaje: 3 },
  { caso: 'texto de otro tipo', texto: 123, puntaje: 3 },
  { caso: 'puntaje 0', texto: 'café', puntaje: 0 },
  { caso: 'puntaje 6', texto: 'café', puntaje: 6 },
  { caso: 'puntaje fraccionario', texto: 'café', puntaje: 3.5 },
  { caso: 'puntaje como cadena', texto: 'café', puntaje: '3' },
])('F07-CA-03 rechaza $caso', async ({ texto, puntaje }) => {
  expect((await esquema()).safeParse({ texto, puntaje }).success).toBe(false);
});
