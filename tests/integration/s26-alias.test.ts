import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { Query } from '../../src/graphql/resolvers/Query';

const host = 'origen.test';
const documento = `
  query Dentro { a: yo { usuario } b: yo { usuario } c: __typename d: __typename e: __typename }
  query Fuera { ...Varios }
  fragment Varios on Query { a: yo { usuario } b: yo { usuario } c: __typename d: __typename e: __typename f: __typename }
`;

function espiarYo() {
  const yo = Query.yo;
  if (typeof yo !== 'function') throw new Error('La fixture requiere el resolver yo.');
  return vi.spyOn(Query as { yo: typeof yo }, 'yo');
}

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let resolverYo: ReturnType<typeof espiarYo>;

beforeAll(async () => {
  resolverYo = espiarYo();
  aplicacion = await crearAplicacion();
});
afterEach(() => resolverYo.mockClear());
afterAll(async () => {
  try {
    await aplicacion?.cerrar();
  } finally {
    vi.restoreAllMocks();
  }
});

function enviar(operationName: string, query = documento) {
  return request(aplicacion.app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`)
    .send({ operationName, query });
}

test('S26-CA-01 y S26-CA-07 permiten cinco alias aunque otra operación tenga seis', async () => {
  const respuesta = await enviar('Dentro');

  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toEqual({ data: { a: null, b: null, c: 'Query', d: 'Query', e: 'Query' } });
  expect(resolverYo).toHaveBeenCalledTimes(2);
});

test('S26-CA-03 rechaza la operación seleccionada con seis alias antes de resolver', async () => {
  const respuesta = await enviar('Fuera');

  expect.soft(respuesta.status).toBe(400);
  expect.soft(respuesta.body).not.toHaveProperty('data');
  expect.soft(respuesta.body.errors?.[0]).toMatchObject({
    message: 'La consulta supera el límite de alias permitido.',
    extensions: { code: 'TOO_MANY_REQUESTS' },
  });
  expect.soft(respuesta.text).not.toMatch(/stacktrace|fragment Varios/);
  expect(resolverYo).not.toHaveBeenCalled();
});

test('S26-CA-07 conserva la consulta nombrada sin sesión', async () => {
  const respuesta = await enviar('Identidad', 'query Identidad { yo { usuario } }');

  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toEqual({ data: { yo: null } });
  expect(resolverYo).toHaveBeenCalledOnce();
});
