import { ApolloServer, type GraphQLResponse } from '@apollo/server';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { ItemPedido } from '../../src/graphql/resolvers/ItemPedido';
import { Mesa } from '../../src/graphql/resolvers/Mesa';
import { Mutation } from '../../src/graphql/resolvers/Mutation';
import { Pedido } from '../../src/graphql/resolvers/Pedido';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { Query } from '../../src/graphql/resolvers/Query';
import { formatError, opcionesDeValidacion, pluginLimiteDeCosto } from '../../src/graphql/seguridad';
import * as pedidos from '../../src/services/pedidos.service';
import type { PedidoCabecera, Rol } from '../../src/tipos';

// Mutation importa servicios de sesión que leen la configuración de la base al
// cargarse; como en F01-CA-07, se carga .env.test antes de los imports. No se
// abre ninguna conexión.
vi.hoisted(() => {
  if (!process.env.TEST_DATABASE_URL) {
    try {
      process.loadEnvFile('.env.test');
    } catch {
      // Sin .env.test, la configuración informa el error de destino.
    }
  }
});

// Servicios simulados: el resolver se prueba sin PostgreSQL. Las reglas de
// transición y la escritura atómica se prueban en unitarios e integración.
vi.mock('../../src/services/pedidos.service', () => ({
  listarParaPersonal: vi.fn(),
  cambiarEstadoAtomico: vi.fn(),
  listarItems: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../src/services/mesas.service', () => ({
  referenciaDePedido: vi.fn().mockResolvedValue({ tipo: 'mesa', mesa: { id: 104, numero: 4 } }),
}));

type Filtros = { mesaId?: number; estado?: string; limit: number; offset: number };
type ErrorTransicion = new (mensaje?: string) => Error;

// F06 agrega estas funciones; se accede sin importarlas para que el RED compile.
const listarParaPersonal = vi.mocked(Reflect.get(pedidos, 'listarParaPersonal') as (f: Filtros) => Promise<PedidoCabecera[]>);
const cambiarEstadoAtomico = vi.mocked(
  Reflect.get(pedidos, 'cambiarEstadoAtomico') as (id: number, destino: string) => Promise<PedidoCabecera | null>,
);

const COLA = 'query Cola($estado: EstadoPedido) { pedidos(estado: $estado) { id estado } }';
const CAMBIO = `mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
}`;
const cabecera = { id: 7, mesa_id: 104, estado: 'abierto', total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };

let servidor: ApolloServer<ContextoGraphQL>;

beforeAll(async () => {
  const typeDefs = await readFile('src/graphql/schema.graphql', 'utf8');
  servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs,
    resolvers: { Query, Mutation, Pedido, ItemPedido, Producto, Mesa },
    formatError,
    ...opcionesDeValidacion,
    plugins: [pluginLimiteDeCosto<ContextoGraphQL>()],
  });
  await servidor.start();
});
afterAll(async () => { await servidor.stop(); });

beforeEach(() => {
  listarParaPersonal.mockReset().mockResolvedValue([cabecera]);
  cambiarEstadoAtomico.mockReset().mockResolvedValue({ ...cabecera, estado: 'preparando' });
});

function contexto(rol: Rol | null): ContextoGraphQL {
  const usuario = rol ? { id: 1, username: `fixture_${rol}`, rol, nombre: null } : null;
  return { usuario } as ContextoGraphQL;
}

function ejecutar(rol: Rol | null, query: string, variables: Record<string, unknown>) {
  return servidor.executeOperation({ query, variables }, { contextValue: contexto(rol) });
}

function resultado(respuesta: GraphQLResponse) {
  expect(respuesta.body.kind).toBe('single');
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
  return respuesta.body.singleResult;
}

test.each(['admin', 'barista'] as const)(
  'F06-CA-03 ADMIN y BARISTA cambian el estado y un salto responde BAD_USER_INPUT (%s)',
  async (rol) => {
    const valido = resultado(await ejecutar(rol, CAMBIO, { id: '7', estado: 'EN_PREPARACION' }));
    expect(valido.errors).toBeUndefined();
    expect(valido.data).toEqual({ cambiarEstadoPedido: { id: '7', estado: 'EN_PREPARACION' } });
    expect(cambiarEstadoAtomico).toHaveBeenCalledExactlyOnceWith(7, 'preparando');

    const { ErrorTransicionPedido } = await vi.importActual<{ ErrorTransicionPedido: ErrorTransicion }>(
      '../../src/services/estados-pedido',
    );
    cambiarEstadoAtomico.mockRejectedValue(new ErrorTransicionPedido());
    const salto = resultado(await ejecutar(rol, CAMBIO, { id: '7', estado: 'LISTO' }));
    expect(salto.data).toBeNull();
    expect(salto.errors?.[0]).toMatchObject({
      message: 'La transición de estado no es válida.',
      extensions: { code: 'BAD_USER_INPUT' },
    });
  },
);

test.each([
  [null, 'UNAUTHENTICATED', 'Necesitás iniciar sesión.'],
  ['cliente', 'FORBIDDEN', 'No tenés permisos para esta operación.'],
  ['mozo', 'FORBIDDEN', 'No tenés permisos para esta operación.'],
] as const)(
  'F06-CA-04 rechaza anónimo, cliente y mozo sin escribir y responde NOT_FOUND al personal autorizado (%s)',
  async (rol, codigo, mensaje) => {
    const { data, errors } = resultado(await ejecutar(rol, CAMBIO, { id: '7', estado: 'EN_PREPARACION' }));
    expect(data).toBeNull();
    expect(errors?.[0]).toMatchObject({ message: mensaje, extensions: { code: codigo } });
    expect(cambiarEstadoAtomico).not.toHaveBeenCalled();
  },
);

test('F06-CA-04 rechaza anónimo, cliente y mozo sin escribir y responde NOT_FOUND al personal autorizado (inexistente)', async () => {
  cambiarEstadoAtomico.mockResolvedValue(null);
  const { data, errors } = resultado(await ejecutar('barista', CAMBIO, { id: '999', estado: 'EN_PREPARACION' }));
  expect(data).toBeNull();
  expect(errors?.[0]).toMatchObject({ message: 'No se encontró el pedido.', extensions: { code: 'NOT_FOUND' } });

  const malFormado = resultado(await ejecutar('barista', CAMBIO, { id: '007', estado: 'EN_PREPARACION' }));
  expect(malFormado.errors?.[0]).toMatchObject({
    message: 'El identificador de pedido no es válido.',
    extensions: { code: 'BAD_USER_INPUT' },
  });
  expect(cambiarEstadoAtomico).toHaveBeenCalledTimes(1);
});

test.each([
  [null, 'UNAUTHENTICATED'],
  ['cliente', 'FORBIDDEN'],
] as const)('F06-CA-07 reserva la lista de pedidos a ADMIN, BARISTA y MOZO (rechaza %s)', async (rol, codigo) => {
  const { data, errors } = resultado(await ejecutar(rol, COLA, { estado: 'PENDIENTE' }));
  expect(data).toBeNull();
  expect(errors?.[0]?.extensions?.code).toBe(codigo);
  expect(listarParaPersonal).not.toHaveBeenCalled();
});

test.each(['mozo', 'barista', 'admin'] as const)(
  'F06-CA-07 reserva la lista de pedidos a ADMIN, BARISTA y MOZO (permite %s)',
  async (rol) => {
    const { data, errors } = resultado(await ejecutar(rol, COLA, { estado: 'PENDIENTE' }));
    expect(errors).toBeUndefined();
    expect(data).toEqual({ pedidos: [{ id: '7', estado: 'PENDIENTE' }] });
    expect(listarParaPersonal).toHaveBeenCalledExactlyOnceWith({ estado: 'abierto', limit: 20, offset: 0 });
  },
);
