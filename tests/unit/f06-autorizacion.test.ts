import { GraphQLError } from 'graphql';
import { expect, test } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import type { Rol, UsuarioSesion } from '../../src/tipos';

type ModuloAutorizacion = {
  exigirRol: (contexto: ContextoGraphQL, ...roles: Rol[]) => UsuarioSesion;
};

function contexto(rol: Rol | null): ContextoGraphQL {
  const usuario = rol ? { id: 1, username: `fixture_${rol}`, rol, nombre: null } : null;
  return { usuario } as ContextoGraphQL;
}

function capturar(accion: () => unknown): unknown {
  try {
    accion();
  } catch (error) {
    return error;
  }
  return undefined;
}

test('F06-CA-04 F06-CA-07 exigirRol distingue sesión ausente y rol insuficiente', async () => {
  const rutaAutorizacion = '../../src/graphql/autorizacion';
  const { exigirRol } = await import(rutaAutorizacion).catch(() => ({})) as Partial<ModuloAutorizacion>;
  expect(exigirRol, 'F06 debe exportar exigirRol').toBeTypeOf('function');
  if (!exigirRol) return;

  const anonimo = capturar(() => exigirRol(contexto(null), 'admin', 'barista'));
  expect(anonimo).toBeInstanceOf(GraphQLError);
  expect(anonimo).toMatchObject({ message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } });

  for (const rol of ['cliente', 'mozo'] as const) {
    const rechazo = capturar(() => exigirRol(contexto(rol), 'admin', 'barista'));
    expect(rechazo).toBeInstanceOf(GraphQLError);
    expect(rechazo).toMatchObject({ message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } });
  }

  for (const rol of ['admin', 'barista'] as const) {
    expect(exigirRol(contexto(rol), 'admin', 'barista')).toMatchObject({ rol, username: `fixture_${rol}` });
  }
});
