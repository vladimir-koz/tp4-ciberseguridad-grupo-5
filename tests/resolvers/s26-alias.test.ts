import { ApolloServer, type GraphQLResponse } from '@apollo/server';
import { expect, test, vi } from 'vitest';
import { formatError, opcionesDeValidacion, pluginLimiteDeCosto } from '../../src/graphql/seguridad';

const esquema = `
  type Query { activo: Boolean! }
  type Mutation { intento: Boolean }
`;

function datos(respuesta: GraphQLResponse) {
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una sola respuesta GraphQL.');
  return respuesta.body.singleResult;
}

test('S26-CA-03 corta antes del resolver, la reserva y el autenticador', async () => {
  const autenticar = vi.fn(() => true);
  const reservar = vi.fn((intento: () => boolean) => intento());
  const resolver = vi.fn(() => reservar(autenticar));
  const servidor = new ApolloServer({
    typeDefs: esquema,
    resolvers: { Mutation: { intento: resolver } },
    formatError,
    ...opcionesDeValidacion,
    plugins: [pluginLimiteDeCosto()],
  });
  await servidor.start();
  try {
    const rechazada = await servidor.executeOperation({
      query: 'mutation Controlada { a: intento b: intento c: intento d: intento e: intento f: intento }',
    });
    const salida = datos(rechazada);
    expect.soft(rechazada.http.status).toBe(400);
    expect.soft(salida.data).toBeUndefined();
    expect.soft(salida.errors?.[0]?.extensions).toEqual({ code: 'TOO_MANY_REQUESTS' });
    expect.soft(salida.errors?.[0]?.message).toBe('La consulta supera el límite de alias permitido.');
    expect.soft(JSON.stringify(salida.errors) ?? '').not.toMatch(/stacktrace|f: intento/);
    expect.soft(resolver).not.toHaveBeenCalled();
    expect.soft(reservar).not.toHaveBeenCalled();
    expect.soft(autenticar).not.toHaveBeenCalled();

    resolver.mockClear();
    reservar.mockClear();
    autenticar.mockClear();
    const aceptada = datos(await servidor.executeOperation({
      query: 'mutation Controlada { a: intento b: intento c: intento d: intento e: intento }',
    }));
    expect(aceptada.errors).toBeUndefined();
    expect(aceptada.data).toEqual({ a: true, b: true, c: true, d: true, e: true });
    expect(resolver).toHaveBeenCalledTimes(5);
    expect(reservar).toHaveBeenCalledTimes(5);
    expect(autenticar).toHaveBeenCalledTimes(5);
  } finally {
    await servidor.stop();
  }
});
