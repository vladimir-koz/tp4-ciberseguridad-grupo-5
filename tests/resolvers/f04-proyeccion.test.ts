import { ApolloServer } from '@apollo/server';
import { readFile } from 'node:fs/promises';
import { expect, test, vi } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { formatError } from '../../src/graphql/seguridad';

vi.mock('../../src/services/pedidos.service', () => ({
  listarItems: vi.fn().mockResolvedValue([
    { id: 2, pedido_id: 7, producto_id: 3, cantidad: 2, precio_unitario: '7360.00' },
    { id: 3, pedido_id: 7, producto_id: 3, cantidad: 1, precio_unitario: '2500.00' },
  ]),
}));
vi.mock('../../src/services/mesas.service', () => ({
  referenciaDePedido: vi.fn(),
}));
vi.mock('../../src/services/catalogo.service', () => ({
  obtener: vi.fn().mockResolvedValue({
    id: 3, activo: false, nombre: 'Producto editado y de baja', tipo: 'pasteleria',
    precio_base: '9999.00', precio_por_gramo: '0.00', gramos: null,
  }),
}));

const estados = ['abierto', 'preparando', 'listo', 'entregado', 'cancelado'];
const estadosApi = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'];

test('F04-CA-13 traduce los cinco estados en ambos sentidos', async () => {
  const { estadoDesdePersistido, estadoAPersistido } = await vi.importActual<{
    estadoDesdePersistido(estado: string): string;
    estadoAPersistido(estado: string): string;
  }>('../../src/graphql/estado-pedido');

  expect(estados.map(estadoDesdePersistido)).toEqual(estadosApi);
  expect(estadosApi.map(estadoAPersistido)).toEqual(estados);
  expect(() => estadoDesdePersistido('desconocido')).toThrow();
});

test('F04-CA-13 y F03-CA-03 proyectan estados y subtotales de venta sin raíces de F05 o F06', async () => {
  const sdl = await readFile('src/graphql/schema.graphql', 'utf8');
  // La raíz de este servidor de pruebas solo aporta una cabecera del contrato de F06.
  // S30: la cabecera trae el contacto persistido; los campos compartidos no lo entregan.
  const cabecera = { id: 7, mesa_id: null, cliente: 'Contacto privado', total: '17220.00', creado_en: new Date('2026-12-08T12:00:00Z') };
  const { Pedido } = await vi.importActual<{ Pedido: Record<string, never> }>('../../src/graphql/resolvers/Pedido');
  const { ItemPedido } = await vi.importActual<{ ItemPedido: Record<string, never> }>('../../src/graphql/resolvers/ItemPedido');
  const servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs: `${sdl}\nextend type Query { cabecerasFixture: [Pedido!]! }`,
    resolvers: { Query: { cabecerasFixture: () => estados.map(estado => ({ ...cabecera, estado })) }, Pedido, ItemPedido, Producto },
    formatError,
  });
  try {
    const { body } = await servidor.executeOperation({ query: 'query Proyeccion { cabecerasFixture { id estado total creadoEn items { cantidad subtotal producto { id nombre precio } } } }' });
    expect(body.kind).toBe('single');
    if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
    expect(body.singleResult.errors).toBeUndefined();
    expect(body.singleResult.data).toMatchObject({
      cabecerasFixture: estadosApi.map(estado => ({ id: '7', estado, total: 17220, creadoEn: '2026-12-08T12:00:00.000Z',
        items: [{ cantidad: 2, subtotal: 14720, producto: { id: '3', nombre: 'Producto editado y de baja', precio: 9999 } },
          { cantidad: 1, subtotal: 2500, producto: { id: '3', nombre: 'Producto editado y de baja', precio: 9999 } }] })),
    });
    expect(JSON.stringify(body)).not.toContain('Contacto privado');
  } finally {
    await servidor.stop();
  }
});
