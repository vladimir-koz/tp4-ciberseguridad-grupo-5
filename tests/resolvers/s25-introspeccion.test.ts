import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { ApolloServer } from '@apollo/server';
import { afterEach, expect, test, vi } from 'vitest';
import type { ContextoGraphQL } from '../../src/graphql/contexto';

const { entorno } = vi.hoisted(() => ({ entorno: { nodeEnv: 'test' } }));
vi.mock(import('../../src/config'), async (importOriginal) => ({
  default: {
    ...(await importOriginal()).default,
    get nodeEnv() { return entorno.nodeEnv; },
  },
}));

const entradas = [
  { campo: '__schema', seleccion: '__schema { queryType { name } }', esperado: { queryType: { name: 'Query' } } },
  { campo: '__type', seleccion: '__type(name: "Query") { name }', esperado: { name: 'Query' } },
];

afterEach(() => {
  vi.unstubAllEnvs();
  entorno.nodeEnv = 'test';
});

test.each(['production', 'development', 'test'])('S25-CA-01 aplica la política de introspección en %s', async (modo) => {
  if (!process.env.TEST_DATABASE_URL && existsSync('.env.test')) loadEnvFile('.env.test');
  // La configuración original se carga en test para conservar el destino P04.
  await import('../../src/config');
  const { crearAplicacion } = await import('../../src/app');

  entorno.nodeEnv = modo;
  vi.stubEnv('NODE_ENV', modo);
  const aplicacion = await crearAplicacion();
  try {
    expect(aplicacion.apollo).toBeInstanceOf(ApolloServer);
    const servidor = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
    for (const { campo, seleccion, esperado } of entradas) {
      const respuesta = await servidor.executeOperation({
        operationName: 'Inspeccion',
        query: `query Inspeccion { ${seleccion} }`,
      });
      if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una única respuesta de Apollo.');
      const { data, errors } = respuesta.body.singleResult;
      if (modo === 'production') {
        expect(respuesta.http.status).toBe(400);
        expect(data).toBeUndefined();
        expect(errors).toHaveLength(1);
        expect(errors?.[0]?.extensions).toEqual({ code: 'GRAPHQL_VALIDATION_FAILED' });
      } else {
        expect(errors).toBeUndefined();
        expect(data).toEqual({ [campo]: esperado });
      }
    }
  } finally {
    await aplicacion.cerrar();
  }
});
