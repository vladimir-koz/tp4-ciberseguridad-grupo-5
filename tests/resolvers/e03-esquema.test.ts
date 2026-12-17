import type { ApolloServer } from '@apollo/server';
import { afterEach, expect, test, vi } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';

const entorno = vi.hoisted(() => ({ nodeEnv: 'test' }));
vi.mock('../../src/config', () => ({
  default: {
    get nodeEnv() { return entorno.nodeEnv; },
    db: { host: '127.0.0.1', port: 1, database: 'origen_test', user: 'origen_test_app' },
    uploadsDir: '.',
  },
}));
vi.mock('../../src/db', () => ({ query: vi.fn(), pool: { connect: vi.fn() } }));

afterEach(() => vi.unstubAllEnvs());

async function ejecutar(modo: string, query: string) {
  entorno.nodeEnv = modo;
  vi.stubEnv('NODE_ENV', modo);
  const { crearAplicacion } = await import('../../src/app');
  const aplicacion = await crearAplicacion();
  try {
    const apollo = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
    const { body, http } = await apollo.executeOperation({ query });
    if (body.kind !== 'single') throw new Error('Se esperaba una respuesta GraphQL única.');
    return { ...body.singleResult, estado: http.status ?? 200 };
  } finally {
    await aplicacion.cerrar();
  }
}

const mutaciones = ['resetear', 'sembrar'] as const;
const inspeccion = 'query Firmas { __type(name: "Mutation") { fields { name args { name } type { kind ofType { name } } } } }';

test.each(mutaciones)('E03-CA-01 test ofrece %s sin argumentos y con retorno Boolean!', async campo => {
  const respuesta = await ejecutar('test', inspeccion);
  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toMatchObject({
    __type: { fields: expect.arrayContaining([
      { name: campo, args: [], type: { kind: 'NON_NULL', ofType: { name: 'Boolean' } } },
    ]) },
  });
});

test.each(mutaciones)('E03-CA-01 test rechaza argumentos extra de %s en la ubicación del argumento', async campo => {
  const query = `mutation Firma { ${campo}(destino: "fixture") }`;
  const respuesta = await ejecutar('test', query);
  expect(respuesta.estado).toBe(400);
  expect(respuesta.data).toBeUndefined();
  expect(respuesta.errors).toEqual([expect.objectContaining({
    message: 'El documento GraphQL no es válido para el esquema.',
    extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    locations: [{ line: 1, column: query.indexOf('destino') + 1 }],
  })]);
});

test.each(['development', 'production'])('E03-CA-01 %s rechaza ambas operaciones como desconocidas', async modo => {
  const respuesta = await ejecutar(modo, 'mutation Operaciones { resetear sembrar }');
  expect(respuesta.estado).toBe(400);
  expect(respuesta.data).toBeUndefined();
  expect(respuesta.errors).toHaveLength(2);
  for (const error of respuesta.errors ?? []) {
    expect(error).toMatchObject({ message: 'El documento GraphQL no es válido para el esquema.', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } });
  }
});

test('E03-CA-01 el esquema de desarrollo conserva login y omite E03', async () => {
  const respuesta = await ejecutar('development', inspeccion);
  expect(respuesta.errors).toBeUndefined();
  const campos = respuesta.data?.__type as { fields: { name: string }[] };
  expect(campos.fields.map(fila => fila.name)).toContain('login');
  expect(campos.fields.map(fila => fila.name)).not.toContain('resetear');
  expect(campos.fields.map(fila => fila.name)).not.toContain('sembrar');
});

test('E03-CA-01 producción conserva el bloqueo de introspección de S25', async () => {
  const respuesta = await ejecutar('production', inspeccion);
  expect(respuesta.estado).toBe(400);
  expect(respuesta.errors?.[0]?.extensions).toEqual({ code: 'GRAPHQL_VALIDATION_FAILED' });
});
