import { randomUUID } from 'node:crypto';
import { ApolloServer, HeaderMap } from '@apollo/server';
import type { Request, Response } from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { Query } from '../../src/graphql/resolvers/Query';
import { sesiones } from '../../src/middleware/sesion';

const { entorno } = vi.hoisted(() => ({ entorno: { nodeEnv: 'production' } }));
vi.mock(import('../../src/config'), async (importOriginal) => ({
  default: { ...(await importOriginal()).default, get nodeEnv() { return entorno.nodeEnv; } },
}));

const host = 'origen.test';
const tipoSintetico = 'TipoSinteticoS25';
let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let servidor: ApolloServer<ContextoGraphQL>;
let resolverYo: ReturnType<typeof espiarYo>;

function espiarYo() {
  const yo = Query.yo;
  if (typeof yo !== 'function') throw new Error('La prueba requiere el resolver yo.');
  return vi.spyOn(Query as { yo: typeof yo }, 'yo');
}

beforeAll(async () => {
  // Apollo y la configuración Express ven el mismo modo. El banco HTTP conserva P04.
  vi.stubEnv('NODE_ENV', 'production');
  resolverYo = espiarYo();
  aplicacion = await crearAplicacion();
  expect(aplicacion.apollo).toBeInstanceOf(ApolloServer);
  servidor = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
});

afterEach(() => resolverYo?.mockClear());
afterAll(async () => {
  try {
    await aplicacion?.cerrar();
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  }
});

function enviar(operationName: string, query: string, variables: Record<string, unknown> = {}) {
  return request(aplicacion.app).post('/graphql').set('Host', host).set('Origin', `http://${host}`)
    .send({ operationName, query, variables });
}

const introspecciones = [
  { campo: '__schema', query: 'query Inspeccion { __schema { queryType { name } } yo { usuario } }', variables: {} },
  {
    campo: '__type',
    query: 'query Inspeccion($nombre: String!) { __type(name: $nombre) { name } yo { usuario } }',
    variables: { nombre: tipoSintetico },
  },
];

test.each(introspecciones)('S25-CA-01 y S25-CA-04 producción bloquea $campo con un error público', async ({
  campo, query, variables,
}) => {
  const respuesta = await enviar('Inspeccion', query, variables);

  expect(respuesta.status).toBe(400);
  expect(respuesta.body).not.toHaveProperty('data');
  expect(respuesta.body.errors).toHaveLength(1);
  const [error] = respuesta.body.errors;
  expect(error.message).toBe('El documento GraphQL no es válido para el esquema.');
  expect(error.extensions).toStrictEqual({ code: 'GRAPHQL_VALIDATION_FAILED' });
  expect(Object.keys(error).sort()).toEqual(['extensions', 'locations', 'message']);
  expect(respuesta.text).not.toContain(campo);
  expect(respuesta.text).not.toContain(tipoSintetico);
  expect(respuesta.text).not.toContain(query);
  expect(respuesta.text).not.toMatch(/did you mean|quisiste decir|stacktrace|originalError/i);
  expect(resolverYo).not.toHaveBeenCalled();
});

test.each(['development', 'test'])('S25-CA-01 permite introspección por POST JSON en %s', async (modo) => {
  entorno.nodeEnv = modo;
  vi.stubEnv('NODE_ENV', modo);
  let instancia: Awaited<ReturnType<typeof crearAplicacion>> | undefined;
  try {
    instancia = await crearAplicacion();
    const cliente = request(instancia.app);
    const operaciones = [
      { query: 'query Esquema { __schema { queryType { name } } }', operationName: 'Esquema', data: { __schema: { queryType: { name: 'Query' } } } },
      { query: 'query Tipo { __type(name: "Query") { name } }', operationName: 'Tipo', data: { __type: { name: 'Query' } } },
    ];
    for (const { query, operationName, data } of operaciones) {
      const respuesta = await cliente.post('/graphql').set('Host', host).set('Origin', `http://${host}`)
        .send({ operationName, query });
      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ data });
    }
  } finally {
    try {
      await instancia?.cerrar();
    } finally {
      entorno.nodeEnv = 'production';
      vi.stubEnv('NODE_ENV', 'production');
    }
  }
});

test.each(['get', 'head'] as const)('S25-CA-02 el router responde 405 a %s con Accept HTML sin invocar Apollo', async (metodo) => {
  const ejecutar = vi.spyOn(servidor, 'executeHTTPGraphQLRequest');
  try {
    const respuesta = await request(aplicacion.app)[metodo]('/graphql').set('Accept', 'text/html');
    expect(respuesta.status).toBe(405);
    expect(respuesta.headers.allow).toBe('POST');
    expect(respuesta.headers['content-type']).not.toMatch(/^text\/html/i);
    if (metodo === 'get') expect(respuesta.body).toEqual({ error: 'Método no permitido.' });
    else expect(respuesta.text).toBeUndefined();
    expect(ejecutar).not.toHaveBeenCalled();
  } finally {
    ejecutar.mockRestore();
  }
});

test('S25-CA-02 la instancia real de Apollo en producción tiene deshabilitada su landing', async () => {
  const respuesta = await servidor.executeHTTPGraphQLRequest({
    httpGraphQLRequest: {
      method: 'GET',
      headers: new HeaderMap([['accept', 'text/html'], ['apollo-require-preflight', 'true']]),
      search: '',
      body: undefined,
    },
    context: async () => ({ req: { headers: {} } as Request, res: {} as Response, usuario: null }),
  });

  if (respuesta.body.kind !== 'complete') throw new Error('Se esperaba una respuesta completa para GET.');
  expect.soft(respuesta.headers.get('content-type') ?? '').not.toMatch(/^text\/html/i);
  expect(/<(?:!doctype\s+)?html\b/i.test(respuesta.body.string)).toBe(false);
});

test('S25-CA-03 conserva typename y ejecuta consulta y mutación por POST en producción', async () => {
  const sid = randomUUID();
  const usuario = 'fixture_s25';
  const ahora = Date.now();
  sesiones.set(sid, {
    usuario: { id: 25, username: usuario, rol: 'cliente', nombre: null },
    creadaEn: ahora,
    expiraEn: ahora + 60_000,
  });
  try {
    const cookie = `sid=${sid}`;
    const identidad = await enviar('Identidad', 'query Identidad { __typename yo { __typename usuario } }')
      .set('Cookie', cookie);
    expect(identidad.status).toBe(200);
    expect(identidad.body).toEqual({ data: { __typename: 'Query', yo: { __typename: 'Usuario', usuario } } });
    expect(resolverYo).toHaveBeenCalledOnce();

    const cierre = await enviar('Salir', 'mutation Salir { __typename logout }').set('Cookie', cookie);
    expect(cierre.status).toBe(200);
    expect(cierre.body).toEqual({ data: { __typename: 'Mutation', logout: true } });
    expect(sesiones.has(sid)).toBe(false);
    const sinSesion = await enviar('Identidad', 'query Identidad { yo { usuario } }').set('Cookie', cookie);
    expect(sinSesion.status).toBe(200);
    expect(sinSesion.body).toEqual({ data: { yo: null } });
  } finally {
    sesiones.delete(sid);
  }
});
