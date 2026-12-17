import { ApolloServer } from '@apollo/server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';

const host = 'origen.test';
const primera = {
  operationName: 'Primera',
  query: 'query Primera { primera: yo { usuario } }',
};
const segunda = {
  operationName: 'Segunda',
  query: 'query Segunda { segunda: yo { usuario } }',
};

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  aplicacion = await crearAplicacion();
});
afterAll(async () => { await aplicacion?.cerrar(); });
afterEach(() => vi.restoreAllMocks());

function enviar(cuerpo: string) {
  return request(aplicacion.app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`)
    .set('Content-Type', 'application/json')
    .send(cuerpo);
}

test.each([
  { operaciones: [] },
  { operaciones: [primera] },
  { operaciones: [primera, segunda] },
])('S29-CA-01 rechaza arreglos JSON antes de llegar a Apollo (%#)', async ({ operaciones }) => {
  const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
  const respuesta = await enviar(JSON.stringify(operaciones));

  expect(respuesta.status).toBe(400);
  expect(respuesta.body).toStrictEqual({ error: 'Solicitud JSON inválida.' });
  expect(ejecutar).not.toHaveBeenCalled();
});

test('S29-CA-02 ejecuta solo la operación elegida por operationName', async () => {
  const ejecutar = vi.spyOn(ApolloServer.prototype, 'executeHTTPGraphQLRequest');
  const respuesta = await enviar(JSON.stringify({
    operationName: segunda.operationName,
    query: `${primera.query}\n${segunda.query}`,
  }));

  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toStrictEqual({ data: { segunda: null } });
  expect(ejecutar).toHaveBeenCalledTimes(1);
});
