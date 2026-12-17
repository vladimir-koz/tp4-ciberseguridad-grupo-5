import { ApolloServer, type BaseContext } from '@apollo/server';
import type { ValidationRule } from 'graphql';
import { afterEach, expect, test, vi } from 'vitest';
import { pedidoDeFixture, sdlControlado, seisNiveles, sieteNiveles } from '../fixtures/s27-esquema';

type OpcionesDeValidacion = {
  validationRules?: ValidationRule[];
  maxRecursiveSelections?: boolean | number;
};

let servidor: ApolloServer<BaseContext> | undefined;
afterEach(async () => {
  await servidor?.stop();
  servidor = undefined;
});

test('S27-CA-05 rechaza 7 niveles con GRAPHQL_VALIDATION_FAILED sin ejecutar el resolver y ejecuta 6 niveles', async () => {
  const rutaSeguridad = '../../src/graphql/seguridad';
  const { opcionesDeValidacion } = await import(rutaSeguridad) as { opcionesDeValidacion?: OpcionesDeValidacion };
  expect(opcionesDeValidacion, 'S27 debe exportar opcionesDeValidacion para la fábrica y los tests').toBeTypeOf('object');
  if (!opcionesDeValidacion) return;

  const resolverPedido = vi.fn(() => pedidoDeFixture());
  servidor = new ApolloServer<BaseContext>({
    typeDefs: sdlControlado,
    resolvers: { Query: { pedido: resolverPedido, pedidos: () => [] } },
    ...opcionesDeValidacion,
  });
  await servidor.start();

  const rechazada = await servidor.executeOperation({ query: sieteNiveles });
  expect(rechazada.http.status).toBe(400);
  expect(rechazada.body.kind).toBe('single');
  if (rechazada.body.kind !== 'single') return;
  expect(rechazada.body.singleResult.data).toBeUndefined();
  expect(rechazada.body.singleResult.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
  expect(resolverPedido).not.toHaveBeenCalled();

  const aceptada = await servidor.executeOperation({ query: seisNiveles });
  expect(aceptada.body.kind).toBe('single');
  if (aceptada.body.kind !== 'single') return;
  expect(aceptada.body.singleResult.errors).toBeUndefined();
  expect(aceptada.body.singleResult.data).toEqual({
    pedido: { mesa: { pedidos: [{ mesa: { pedidos: [{ id: '3' }] } }] } },
  });
  expect(resolverPedido).toHaveBeenCalledTimes(1);
});
