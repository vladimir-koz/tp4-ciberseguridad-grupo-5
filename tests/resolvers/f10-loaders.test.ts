import { ApolloServer, type GraphQLResponse } from '@apollo/server';
import type { Request, Response } from 'express';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearContexto, type ContextoGraphQL } from '../../src/graphql/contexto';
import { ItemPedido } from '../../src/graphql/resolvers/ItemPedido';
import { Mesa } from '../../src/graphql/resolvers/Mesa';
import { Mutation } from '../../src/graphql/resolvers/Mutation';
import { Pedido } from '../../src/graphql/resolvers/Pedido';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { Query } from '../../src/graphql/resolvers/Query';
import { formatError, opcionesDeValidacion, pluginLimiteDeCosto } from '../../src/graphql/seguridad';
import { obtener } from '../../src/services/pedidos.service';
import type { Rol } from '../../src/tipos';

// Mutation importa servicios de sesión que leen la configuración de la base al
// cargarse; como en F01-CA-07, se carga .env.test antes de los imports.
vi.hoisted(() => {
  if (!process.env.TEST_DATABASE_URL) {
    try {
      process.loadEnvFile('.env.test');
    } catch {
      // Sin .env.test, la configuración informa el error de destino.
    }
  }
});

// Solo la cabecera es simulada; las relaciones pasan por loaders con lecturas falsas.
vi.mock('../../src/services/pedidos.service', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/services/pedidos.service')>(),
  obtener: vi.fn(),
}));

type Cargador = { load: (clave: never) => Promise<unknown> };
type Loaders = Record<'itemsPorPedido' | 'productoPorId' | 'referenciaMesaPorPedido' | 'pedidosPorMesa', Cargador>;
type ModuloLoaders = { crearLoaders: (lecturas: Record<string, unknown>) => Loaders };

const creadoEn = new Date('2026-12-08T12:00:00Z');
const cabecera = { id: 7, mesa_id: 104, cliente: 'Caro', estado: 'abierto', total: '2500.00', creado_en: creadoEn };

function lecturasFalsas() {
  return {
    listarItemsDePedidos: vi.fn(async () => [{ id: 1, pedido_id: 7, producto_id: 3, cantidad: 1, precio_unitario: '2500.00' }]),
    obtenerProductosPorIds: vi.fn(async () => []),
    referenciasDePedidos: vi.fn(async (ids: readonly number[]) =>
      ids.map((pedidoId) => ({ pedidoId, referencia: { tipo: 'mesa', mesa: { id: 104, numero: 4 } } }))),
    listarPorMesas: vi.fn(async () => [cabecera]),
  };
}

async function crearLoadersDePrueba(lecturas: Record<string, unknown>): Promise<Loaders | undefined> {
  const rutaLoaders = '../../src/graphql/loaders';
  const modulo = await import(rutaLoaders).catch(() => ({})) as Partial<ModuloLoaders>;
  expect(modulo.crearLoaders, 'F10 debe exportar crearLoaders').toBeTypeOf('function');
  return modulo.crearLoaders?.(lecturas);
}

function contexto(rol: Rol | null, loaders: Loaders): ContextoGraphQL {
  const usuario = rol ? { id: 1, username: `fixture_${rol}`, rol, nombre: null } : null;
  return { usuario, loaders } as unknown as ContextoGraphQL;
}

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
beforeEach(() => { vi.mocked(obtener).mockReset().mockResolvedValue(cabecera); });

function resultado(respuesta: GraphQLResponse) {
  expect(respuesta.body.kind).toBe('single');
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
  return respuesta.body.singleResult;
}

const SENSIBLE = 'query Sensible { pedido(id: "7") { cliente mesa { pedidos { id } } } }';

test('F10-CA-03 cada petición usa loaders propios y la autorización precede a la carga', async () => {
  // El contexto real crea un juego de loaders nuevo por petición.
  const peticion = { headers: {}, get: () => undefined } as unknown as Request;
  const [a, b] = await Promise.all([
    crearContexto({ req: peticion, res: {} as Response }),
    crearContexto({ req: peticion, res: {} as Response }),
  ]);
  const loadersA: unknown = Reflect.get(a, 'loaders');
  expect(loadersA, 'crearContexto debe crear loaders').toBeTypeOf('object');
  expect(loadersA).not.toBe(Reflect.get(b, 'loaders'));

  const lecturasMozo = lecturasFalsas();
  const lecturasAnonimo = lecturasFalsas();
  const loadersMozo = await crearLoadersDePrueba(lecturasMozo);
  const loadersAnonimo = await crearLoadersDePrueba(lecturasAnonimo);
  if (!loadersMozo || !loadersAnonimo) return;
  expect(loadersMozo.pedidosPorMesa).not.toBe(loadersAnonimo.pedidosPorMesa);
  const cargaAnonima = vi.spyOn(loadersAnonimo.pedidosPorMesa, 'load');

  const mozo = resultado(await servidor.executeOperation({ query: SENSIBLE }, { contextValue: contexto('mozo', loadersMozo) }));
  expect(mozo.errors).toBeUndefined();
  expect(mozo.data).toEqual({ pedido: { cliente: 'Caro', mesa: { pedidos: [{ id: '7' }] } } });

  const anonimo = resultado(await servidor.executeOperation({ query: SENSIBLE }, { contextValue: contexto(null, loadersAnonimo) }));
  expect(anonimo.data).toEqual({ pedido: { cliente: null, mesa: { pedidos: null } } });
  expect(anonimo.errors?.map((e) => e.extensions?.code)).toEqual(['UNAUTHENTICATED', 'UNAUTHENTICATED']);
  expect(cargaAnonima).not.toHaveBeenCalled();
  expect(lecturasAnonimo.listarPorMesas).not.toHaveBeenCalled();
  expect(lecturasMozo.listarPorMesas).toHaveBeenCalledTimes(1);
});

test('F10-CA-04 solo se invocan los loaders de los campos seleccionados', async () => {
  const loaders = await crearLoadersDePrueba(lecturasFalsas());
  if (!loaders) return;
  const cargas = {
    items: vi.spyOn(loaders.itemsPorPedido, 'load'),
    productos: vi.spyOn(loaders.productoPorId, 'load'),
    mesas: vi.spyOn(loaders.referenciaMesaPorPedido, 'load'),
    pedidosDeMesa: vi.spyOn(loaders.pedidosPorMesa, 'load'),
  };

  const sinRelaciones = resultado(await servidor.executeOperation(
    { query: 'query SinRelaciones { pedido(id: "7") { id estado total } }' }, { contextValue: contexto(null, loaders) },
  ));
  expect(sinRelaciones.errors).toBeUndefined();
  for (const carga of Object.values(cargas)) expect(carga).not.toHaveBeenCalled();

  const soloItems = resultado(await servidor.executeOperation(
    { query: 'query SoloItems { pedido(id: "7") { items { cantidad } } }' }, { contextValue: contexto(null, loaders) },
  ));
  expect(soloItems.errors).toBeUndefined();
  expect(soloItems.data).toEqual({ pedido: { items: [{ cantidad: 1 }] } });
  expect(cargas.items).toHaveBeenCalledTimes(1);
  expect(cargas.productos).not.toHaveBeenCalled();
  expect(cargas.mesas).not.toHaveBeenCalled();
  expect(cargas.pedidosDeMesa).not.toHaveBeenCalled();
});
