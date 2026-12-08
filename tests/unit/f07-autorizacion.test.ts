import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import type { Rol, UsuarioSesion } from '../../src/tipos';

type ExigirRol = (contexto: ContextoGraphQL, ...roles: Rol[]) => UsuarioSesion;

async function guarda(): Promise<ExigirRol> {
  expect(existsSync('src/graphql/autorizacion.ts'), 'Falta el guarda compartido de F06 en src/graphql/autorizacion.ts.').toBe(true);
  const ruta = '../../src/graphql/autorizacion';
  const { exigirRol } = await import(ruta) as { exigirRol: ExigirRol };
  expect(exigirRol).toBeTypeOf('function');
  return exigirRol;
}

const roles = ['admin', 'barista', 'mozo', 'cliente'] as const;
const usuario = (rol: Rol): UsuarioSesion => ({ id: 7, username: 'f07_cuenta', nombre: 'Nombre visible', rol });
const sinSesion = { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } };
const prohibido = { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } };

function contextoVivo(leer: () => UsuarioSesion | null): ContextoGraphQL {
  return {
    req: {} as ContextoGraphQL['req'],
    res: {} as ContextoGraphQL['res'],
    get usuario() { return leer(); },
  };
}

test('F07-CA-02 exigirRol rechaza la ausencia de sesión', async () => {
  const exigirRol = await guarda();
  expect(() => exigirRol(contextoVivo(() => null), ...roles)).toThrow(expect.objectContaining(sinSesion));
});

test.each(roles)('F07-CA-02 exigirRol devuelve la identidad con rol permitido %s', async (rol) => {
  const exigirRol = await guarda();
  const identidad = usuario(rol);
  expect(exigirRol(contextoVivo(() => identidad), ...roles)).toBe(identidad);
});

test.each(['barista', 'mozo', 'cliente'] as const)('F07-CA-04 exigirRol niega el borrado al rol %s', async (rol) => {
  const exigirRol = await guarda();
  expect(() => exigirRol(contextoVivo(() => usuario(rol)), 'admin')).toThrow(expect.objectContaining(prohibido));
});

test('F07-CA-06 exigirRol vuelve a leer la identidad del mismo contexto', async () => {
  const exigirRol = await guarda();
  const admin = usuario('admin');
  const cliente = { ...usuario('cliente'), id: 8, username: 'f07_otra_cuenta' };
  let identidad: UsuarioSesion | null = admin;
  const contexto = contextoVivo(() => identidad);

  expect(exigirRol(contexto, 'admin')).toBe(admin);
  identidad = cliente;
  expect(exigirRol(contexto, 'cliente')).toBe(cliente);
  expect(() => exigirRol(contexto, 'admin')).toThrow(expect.objectContaining(prohibido));
  identidad = null;
  expect(() => exigirRol(contexto, 'admin')).toThrow(expect.objectContaining(sinSesion));
});
