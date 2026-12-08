import { ApolloServer, type GraphQLResponse } from '@apollo/server';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { CATALOGO, calcularPrecio } from '../../src/catalogo';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { ItemPedido } from '../../src/graphql/resolvers/ItemPedido';
import { Mesa } from '../../src/graphql/resolvers/Mesa';
import { Pedido } from '../../src/graphql/resolvers/Pedido';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { Query } from '../../src/graphql/resolvers/Query';
import { formatError, opcionesDeValidacion, pluginLimiteDeCosto } from '../../src/graphql/seguridad';
import * as catalogo from '../../src/services/catalogo.service';
import * as mesas from '../../src/services/mesas.service';
import * as pedidos from '../../src/services/pedidos.service';
import type { PedidoCabecera } from '../../src/tipos';

// Lecturas simuladas: el resolver se prueba sin PostgreSQL. La integración real
// está en tests/integration/f05-seguimiento.test.ts.
vi.mock('../../src/services/pedidos.service', () => ({ obtener: vi.fn(), listarItems: vi.fn() }));
vi.mock('../../src/services/mesas.service', () => ({ referenciaDePedido: vi.fn() }));
vi.mock('../../src/services/catalogo.service', () => ({ obtener: vi.fn() }));
vi.mock('../../src/services/comentarios.service', () => ({ listar: vi.fn() }));

const SEGUIR_PEDIDO = `query SeguirPedido($id: ID!) {
  pedido(id: $id) {
    id estado creadoEn total
    mesa { numero }
    items { cantidad subtotal producto { nombre } }
  }
}`;

function productoDeReferencia(id: number, nombre: string) {
  const datos = CATALOGO.find((producto) => producto.nombre === nombre);
  if (!datos) throw new Error(`Falta ${nombre} en el catálogo del TP4.`);
  return { ...datos, id, activo: true, precio: calcularPrecio(datos) };
}

const productos = new Map([
  [3, productoDeReferencia(3, 'Espresso Mediano Colombia')],
  [4, productoDeReferencia(4, 'Muffin de chocolate')],
]);
const cabecera = { id: 7, mesa_id: 104, estado: 'abierto', total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };
const items = [
  { id: 11, pedido_id: 7, producto_id: 3, cantidad: 2, precio_unitario: '7360.00' },
  { id: 12, pedido_id: 7, producto_id: 4, cantidad: 1, precio_unitario: '2500.00' },
];
const itemsEsperados = [
  { cantidad: 2, subtotal: 14720, producto: { nombre: 'Espresso Mediano Colombia' } },
  { cantidad: 1, subtotal: 2500, producto: { nombre: 'Muffin de chocolate' } },
];

// F05 agrega la lectura de cabecera; se accede sin importarla para que el RED compile.
const obtener = vi.mocked(Reflect.get(pedidos, 'obtener') as (id: number) => Promise<PedidoCabecera | null>);

let servidor: ApolloServer<ContextoGraphQL>;

beforeAll(async () => {
  const typeDefs = await readFile('src/graphql/schema.graphql', 'utf8');
  servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs,
    resolvers: { Query, Pedido, ItemPedido, Producto, Mesa },
    formatError,
    ...opcionesDeValidacion,
    plugins: [pluginLimiteDeCosto<ContextoGraphQL>()],
  });
  await servidor.start();
});
afterAll(async () => { await servidor.stop(); });

beforeEach(() => {
  vi.mocked(obtener).mockReset().mockResolvedValue(cabecera);
  vi.mocked(pedidos.listarItems).mockReset().mockResolvedValue(items);
  vi.mocked(mesas.referenciaDePedido).mockReset().mockResolvedValue({ tipo: 'mesa', mesa: { id: 104, numero: 4 } });
  vi.mocked(catalogo.obtener).mockReset().mockImplementation(async (id) => productos.get(Number(id)) ?? null);
});

// Seguimiento anónimo: el contexto no tiene usuario.
function seguir(id: string) {
  return servidor.executeOperation(
    { query: SEGUIR_PEDIDO, variables: { id } },
    { contextValue: { usuario: null } as ContextoGraphQL },
  );
}

function resultado(respuesta: GraphQLResponse) {
  expect(respuesta.body.kind).toBe('single');
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
  return respuesta.body.singleResult;
}

test('F05-CA-01 devuelve a un anónimo estado, mesa, ítems, total y fecha del pedido', async () => {
  const { data, errors } = resultado(await seguir('7'));
  expect(errors).toBeUndefined();
  expect(data).toEqual({
    pedido: {
      id: '7',
      estado: 'PENDIENTE',
      creadoEn: '2026-12-08T12:00:00.000Z',
      total: 17220,
      mesa: { numero: 4 },
      items: itemsEsperados,
    },
  });
  expect(obtener).toHaveBeenCalledExactlyOnceWith(7);
});

test.each(['abc', '0', '-1', '1.5', '007', '', '2147483648'])(
  'F05-CA-02 responde BAD_USER_INPUT sin leer la base y NOT_FOUND para un ID inexistente (mal formado "%s")',
  async (id) => {
    const respuesta = await seguir(id);
    const { data, errors } = resultado(respuesta);
    expect(respuesta.http.status ?? 200).toBe(200);
    expect(data).toEqual({ pedido: null });
    expect(errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
    expect(errors?.[0]?.message).toBe('El identificador de pedido no es válido.');
    if (id !== '') expect(errors?.[0]?.message).not.toContain(id);
    expect(obtener).not.toHaveBeenCalled();
  },
);

test('F05-CA-02 responde BAD_USER_INPUT sin leer la base y NOT_FOUND para un ID inexistente (inexistente)', async () => {
  vi.mocked(obtener).mockResolvedValue(null);
  const respuesta = await seguir('999');
  const { data, errors } = resultado(respuesta);
  expect(respuesta.http.status ?? 200).toBe(200);
  expect(data).toEqual({ pedido: null });
  expect(errors?.[0]?.extensions?.code).toBe('NOT_FOUND');
  expect(errors?.[0]?.message).toBe('No se encontró el pedido.');
  expect(errors?.[0]?.message).not.toContain('999');
});

test('F05-CA-03 devuelve mesa nula para un pedido para retirar', async () => {
  vi.mocked(obtener).mockResolvedValue({ ...cabecera, mesa_id: null });
  vi.mocked(mesas.referenciaDePedido).mockResolvedValue({ tipo: 'retiro' });
  const { data, errors } = resultado(await seguir('7'));
  expect(errors).toBeUndefined();
  expect(data).toEqual({
    pedido: {
      id: '7',
      estado: 'PENDIENTE',
      creadoEn: '2026-12-08T12:00:00.000Z',
      total: 17220,
      mesa: null,
      items: itemsEsperados,
    },
  });
});
