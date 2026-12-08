import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { ZodType } from 'zod';

async function esquema() {
  expect(existsSync('src/graphql/validaciones/login.ts'), 'Falta el validador Zod de login de F08.').toBe(true);
  const ruta = '../../src/graphql/validaciones/login';
  const { esquemaLogin } = await import(ruta) as { esquemaLogin?: ZodType };
  if (!esquemaLogin) throw new Error('F08 debe exponer esquemaLogin.');
  return esquemaLogin;
}

test.each([
  { usuario: '', contrasena: 'fixture' },
  { usuario: 'fixture', contrasena: '' },
  { usuario: 7, contrasena: 'fixture' },
  { usuario: 'fixture', contrasena: null },
])('F08-CA-08 rechaza entradas vacías o de tipo inválido (%#)', async (entrada) => {
  expect((await esquema()).safeParse(entrada).success).toBe(false);
});

test('F08-CA-08 conserva las credenciales como texto exacto', async () => {
  const entrada = { usuario: '  cuenta de prueba  ', contrasena: '  contraseña de fixture  ' };
  expect((await esquema()).safeParse(entrada)).toEqual({ success: true, data: entrada });
});
