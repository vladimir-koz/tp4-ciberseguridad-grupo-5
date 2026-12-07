import { ApolloServer, type ApolloServerPlugin, type BaseContext, type GraphQLResponse } from '@apollo/server';
import type { ValidationRule } from 'graphql';
import { afterEach, expect, test, vi } from 'vitest';
import { formatError } from '../../src/graphql/seguridad';
import {
  costoDentroDelPresupuesto,
  costoExcedido,
  limitAnidadoFueraDeRango,
  offsetPorVariable,
  pedidoDeFixture,
  sdlControlado,
} from '../fixtures/s27-esquema';

type ModuloSeguridad = {
  opcionesDeValidacion: { validationRules: ValidationRule[]; maxRecursiveSelections: boolean | number };
  pluginLimiteDeCosto: () => ApolloServerPlugin<BaseContext>;
};

const MENSAJE_COSTO = 'La consulta supera el costo máximo permitido.';
const MENSAJE_PAGINACION = 'Los parámetros de paginación están fuera del rango permitido.';

let servidor: ApolloServer<BaseContext> | undefined;
afterEach(async () => {
  await servidor?.stop();
  servidor = undefined;
});

async function prepararServidor() {
  const rutaSeguridad = '../../src/graphql/seguridad';
  const { opcionesDeValidacion, pluginLimiteDeCosto } = await import(rutaSeguridad) as Partial<ModuloSeguridad>;
  expect(opcionesDeValidacion, 'S27 debe exportar opcionesDeValidacion').toBeTypeOf('object');
  expect(pluginLimiteDeCosto, 'S28 debe exportar pluginLimiteDeCosto').toBeTypeOf('function');
  if (!opcionesDeValidacion || !pluginLimiteDeCosto) return undefined;

  const resolverPedido = vi.fn(() => pedidoDeFixture());
  const resolverPedidos = vi.fn(() => [pedidoDeFixture()]);
  servidor = new ApolloServer<BaseContext>({
    typeDefs: sdlControlado,
    resolvers: { Query: { pedido: resolverPedido, pedidos: resolverPedidos } },
    formatError,
    ...opcionesDeValidacion,
    plugins: [pluginLimiteDeCosto()],
  });
  await servidor.start();
  return { servidor, resolverPedido, resolverPedidos };
}

function afirmarRechazo(respuesta: GraphQLResponse, codigo: string, mensaje: string, sinEco: string[]): void {
  expect(respuesta.http.status).toBe(400);
  expect(respuesta.body.kind).toBe('single');
  if (respuesta.body.kind !== 'single') return;
  const { data, errors } = respuesta.body.singleResult;
  expect(data).toBeUndefined();
  expect(errors?.[0]?.extensions?.code).toBe(codigo);
  expect(errors?.[0]?.message).toBe(mensaje);
  for (const texto of sinEco) expect(JSON.stringify(errors)).not.toContain(texto);
}

test('S28-CA-02 rechaza el costo excedido con TOO_MANY_REQUESTS sin ejecutar y ejecuta la versión dentro del presupuesto', async () => {
  const preparado = await prepararServidor();
  if (!preparado) return;
  const { resolverPedidos } = preparado;

  const rechazada = await preparado.servidor.executeOperation({ query: costoExcedido });
  afirmarRechazo(rechazada, 'TOO_MANY_REQUESTS', MENSAJE_COSTO, ['5202', '5.202', 'pedidos']);
  expect(resolverPedidos).not.toHaveBeenCalled();

  const aceptada = await preparado.servidor.executeOperation({ query: costoDentroDelPresupuesto });
  expect(aceptada.body.kind).toBe('single');
  if (aceptada.body.kind !== 'single') return;
  expect(aceptada.body.singleResult.errors).toBeUndefined();
  expect(aceptada.body.singleResult.data).toEqual({
    a: [{ mesa: { pedidos: [{ id: '2' }] } }],
    b: [{ mesa: { pedidos: [{ id: '2' }] } }],
  });
  expect(resolverPedidos).toHaveBeenCalledTimes(2);
});

test.each([
  ['limit literal 51 en una lista anidada', limitAnidadoFueraDeRango, undefined, '51'],
  ['offset 10.001 por variable', offsetPorVariable, { desde: 10_001 }, '10001'],
])('S28-CA-05 rechaza paginación fuera de rango en listas anidadas con BAD_USER_INPUT sin ejecutar (%s)',
  async (_caso, query, variables, valor) => {
    const preparado = await prepararServidor();
    if (!preparado) return;
    const respuesta = await preparado.servidor.executeOperation({ query, variables });
    afirmarRechazo(respuesta, 'BAD_USER_INPUT', MENSAJE_PAGINACION, [valor]);
    expect(preparado.resolverPedido).not.toHaveBeenCalled();
    expect(preparado.resolverPedidos).not.toHaveBeenCalled();
  });
