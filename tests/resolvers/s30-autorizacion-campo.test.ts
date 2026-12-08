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
import { listarParaPersonal, obtener, type FiltrosCola } from '../../src/services/pedidos.service';
import type { PedidoCabecera, Rol } from '../../src/tipos';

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

// Lecturas simuladas: la autorización por campo se prueba sin PostgreSQL.
vi.mock('../../src/services/pedidos.service', () => ({
  obtener: vi.fn(),
  listarParaPersonal: vi.fn(),
  listarItems: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../src/services/mesas.service', () => ({
  referenciaDePedido: vi.fn().mockResolvedValue({ tipo: 'mesa', mesa: { id: 104, numero: 4 } }),
}));

type Fila = PedidoCabecera & { cliente: string | null };
const creadoEn = new Date('2026-12-08T12:00:00Z');
const fila = (id: number, estado: string, cliente: string | null = null): Fila =>
  ({ id, mesa_id: 104, estado, total: '2500.00', creado_en: creadoEn, cliente });
// Cinco pedidos de la mesa 4 (id 104); el 7 tiene el contacto.
const pedidosDeLaMesa = [fila(7, 'abierto', 'Caro'), fila(8, 'preparando'), fila(9, 'abierto'), fila(10, 'listo'), fila(11, 'abierto')];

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
  vi.mocked(obtener).mockReset().mockResolvedValue(pedidosDeLaMesa[0]);
  // Emula el servicio de F06: filtra, ordena por ID y pagina después de filtrar.
  vi.mocked(listarParaPersonal).mockReset().mockImplementation(async ({ mesaId, estado, limit, offset }: FiltrosCola) =>
    pedidosDeLaMesa.filter((p) => (mesaId === undefined || p.mesa_id === mesaId) && (estado === undefined || p.estado === estado))
      .slice(offset, offset + limit));
});

function contexto(rol: Rol | null): ContextoGraphQL {
  const usuario = rol ? { id: 1, username: `fixture_${rol}`, rol, nombre: null } : null;
  return { usuario } as ContextoGraphQL;
}

function ejecutar(rol: Rol | null, query: string) {
  return servidor.executeOperation({ query }, { contextValue: contexto(rol) });
}

function resultado(respuesta: GraphQLResponse) {
  expect(respuesta.body.kind).toBe('single');
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
  return respuesta.body.singleResult;
}

const variantes = [
  ['directa', `query Directa { pedido(id: "7") { estado total cliente mesa { numero pedidos { id cliente } } } }`,
    'cliente', 'pedidos'],
  ['con alias', `query ConAlias { pedido(id: "7") { estado total contacto: cliente mesa { numero otros: pedidos { id } } } }`,
    'contacto', 'otros'],
  ['en fragment', `query EnFragment { pedido(id: "7") { estado total ...Sensibles } }
    fragment Sensibles on Pedido { cliente mesa { numero pedidos { id } } }`, 'cliente', 'pedidos'],
] as const;

test.each([null, 'cliente'] as const)(
  'S30-CA-01 anula cliente y Mesa.pedidos para anónimo y cliente, directo, con alias y en fragments, sin leer datos (%s)',
  async (rol) => {
    const codigo = rol === null ? 'UNAUTHENTICATED' : 'FORBIDDEN';
    for (const [variante, query, campoCliente, campoPedidos] of variantes) {
      const { data, errors } = resultado(await ejecutar(rol, query));
      expect(data, variante).toEqual({
        pedido: { estado: 'PENDIENTE', total: 2500, [campoCliente]: null, mesa: { numero: 4, [campoPedidos]: null } },
      });
      expect(errors?.map((e) => [e.path, e.extensions?.code]), variante).toEqual(expect.arrayContaining([
        [['pedido', campoCliente], codigo],
        [['pedido', 'mesa', campoPedidos], codigo],
      ]));
      expect(errors, variante).toHaveLength(2);
    }
    expect(listarParaPersonal).not.toHaveBeenCalled();
  },
);

test.each(['admin', 'barista', 'mozo'] as const)(
  'S30-CA-02 entrega cliente y pedidos de la mesa filtrados y paginados al personal (%s)',
  async (rol) => {
    const { data, errors } = resultado(await ejecutar(rol, `query Personal {
      pedido(id: "7") {
        cliente
        mesa {
          todos: pedidos { id cliente }
          pendientes: pedidos(estado: PENDIENTE) { id }
          pagina: pedidos(limit: 2, offset: 1) { id }
          ninguno: pedidos(estado: ENTREGADO) { id }
        }
      }
    }`));
    expect(errors).toBeUndefined();
    expect(data).toEqual({
      pedido: {
        cliente: 'Caro',
        mesa: {
          todos: [
            { id: '7', cliente: 'Caro' }, { id: '8', cliente: null }, { id: '9', cliente: null },
            { id: '10', cliente: null }, { id: '11', cliente: null },
          ],
          pendientes: [{ id: '7' }, { id: '9' }, { id: '11' }],
          pagina: [{ id: '8' }, { id: '9' }],
          ninguno: [],
        },
      },
    });
    expect(listarParaPersonal).toHaveBeenCalledWith({ mesaId: 104, estado: 'abierto', limit: 20, offset: 0 });
    expect(listarParaPersonal).toHaveBeenCalledWith({ mesaId: 104, limit: 2, offset: 1 });
  },
);

test('S30-CA-03 rechaza 7 niveles y limit 51 sobre Mesa.pedidos antes de ejecutar', async () => {
  const siete = await ejecutar('admin', 'query Siete { pedido(id: "7") { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }');
  expect(siete.http.status).toBe(400);
  expect(resultado(siete).errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');

  const fueraDeRango = await ejecutar('admin', 'query FueraDeRango { pedido(id: "7") { mesa { pedidos(limit: 51) { id } } } }');
  expect(fueraDeRango.http.status).toBe(400);
  expect(resultado(fueraDeRango).errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
  expect(obtener).not.toHaveBeenCalled();
  expect(listarParaPersonal).not.toHaveBeenCalled();

  const seis = resultado(await ejecutar('admin', 'query Seis { pedido(id: "7") { mesa { pedidos { mesa { pedidos { id } } } } } }'));
  expect(seis.errors).toBeUndefined();
  expect(seis.data).toMatchObject({ pedido: { mesa: { pedidos: expect.arrayContaining([{ mesa: { pedidos: expect.any(Array) } }]) } } });
});
