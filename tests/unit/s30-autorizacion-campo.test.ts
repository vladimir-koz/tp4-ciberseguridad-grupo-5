import { GraphQLError, type GraphQLResolveInfo } from 'graphql';
import { expect, test, vi } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import type { Rol } from '../../src/tipos';

type Resolver = (padre: unknown, args: unknown, contexto: ContextoGraphQL, info: GraphQLResolveInfo) => unknown;
type ModuloAutorizacion = { soloPersonal: (resolver: Resolver) => Resolver };

function contexto(rol: Rol | null): ContextoGraphQL {
  const usuario = rol ? { id: 1, username: `fixture_${rol}`, rol, nombre: null } : null;
  return { usuario } as ContextoGraphQL;
}

const info = {} as GraphQLResolveInfo;

test.each([
  [null, 'UNAUTHENTICATED'],
  ['cliente', 'FORBIDDEN'],
] as const)('S30-CA-05 soloPersonal autoriza antes de invocar el resolver interno (rechaza %s)', async (rol, codigo) => {
  const rutaAutorizacion = '../../src/graphql/autorizacion';
  const { soloPersonal } = await import(rutaAutorizacion) as Partial<ModuloAutorizacion>;
  expect(soloPersonal, 'S30 debe exportar soloPersonal').toBeTypeOf('function');
  if (!soloPersonal) return;

  const interno = vi.fn<Resolver>(() => 'dato sensible');
  let error: unknown;
  try {
    soloPersonal(interno)({ id: 7 }, {}, contexto(rol), info);
  } catch (capturado) {
    error = capturado;
  }
  expect(error).toBeInstanceOf(GraphQLError);
  expect(error).toMatchObject({ extensions: { code: codigo } });
  expect(interno).not.toHaveBeenCalled();
});

test.each(['mozo', 'barista', 'admin'] as const)(
  'S30-CA-05 soloPersonal autoriza antes de invocar el resolver interno (permite %s)',
  async (rol) => {
    const rutaAutorizacion = '../../src/graphql/autorizacion';
    const { soloPersonal } = await import(rutaAutorizacion) as Partial<ModuloAutorizacion>;
    expect(soloPersonal, 'S30 debe exportar soloPersonal').toBeTypeOf('function');
    if (!soloPersonal) return;

    const interno = vi.fn<Resolver>(() => 'dato sensible');
    const padre = { id: 7 };
    const args = { estado: 'PENDIENTE' };
    const ctx = contexto(rol);
    expect(soloPersonal(interno)(padre, args, ctx, info)).toBe('dato sensible');
    expect(interno).toHaveBeenCalledExactlyOnceWith(padre, args, ctx, info);
  },
);
