import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

// En producción la app corre con `node --import tsx` y tanto el código propio
// como Apollo cargan la versión CommonJS de graphql. Vitest, en cambio,
// resolvería `import 'graphql'` a la versión ESM (index.mjs) y quedarían dos
// clases GraphQLError distintas: Apollo no reconocería los errores propios
// (instanceof) y los trataría como internos. El alias usa la misma instancia
// que en producción.
const resolverComoEnProduccion = {
  alias: [{ find: /^graphql$/, replacement: createRequire(import.meta.url).resolve('graphql') }],
};

const opcionesHttp = {
  setupFiles: ['tests/setup-http.ts'],
  isolate: true,
  fileParallelism: false,
  testTimeout: 15000,
  hookTimeout: 90000,
} as const;

export default defineConfig({
  test: {
    projects: [
      {
        resolve: resolverComoEnProduccion,
        test: {
          name: 'unitarios',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        resolve: resolverComoEnProduccion,
        test: {
          name: 'resolvers',
          include: ['tests/resolvers/**/*.test.ts'],
        },
      },
      {
        resolve: resolverComoEnProduccion,
        test: {
          ...opcionesHttp,
          name: 'http',
          exclude: ['tests/integration/e03-reset-seed.test.ts'],
          include: [
            'tests/integration/**/*.test.ts',
          ],
        },
      },
      {
        resolve: resolverComoEnProduccion,
        test: {
          name: 'e03',
          include: ['tests/integration/e03-reset-seed.test.ts'],
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
      {
        resolve: resolverComoEnProduccion,
        test: {
          ...opcionesHttp,
          name: 'seguridad',
          include: [
            'tests/seguridad*.test.ts',
            'tests/integration/s2[5-9]-*.test.ts',
            'tests/integration/s3[0-2]-*.test.ts',
            'tests/integration/f08-*.test.ts',
            'tests/integration/f07-*.test.ts',
            'tests/integration/f09-*.test.ts',
            'tests/integration/c05-imagenes.test.ts',
            'tests/integration/c08-*.test.ts',
            'tests/integration/f01-endpoint.test.ts',
            'tests/integration/f02-regresiones-catalogo.test.ts',
            'tests/integration/f04-crear-pedido.test.ts',
            'tests/integration/f06-cola.test.ts',
            'tests/integration/f10-n-mas-uno.test.ts',
          ],
        },
      },
      {
        resolve: resolverComoEnProduccion,
        test: {
          name: 'seguridad-graphql',
          include: [
            'tests/{unit,resolvers}/s2[5-9]-*.test.ts',
            'tests/{unit,resolvers}/s3[0-2]-*.test.ts',
            'tests/{unit,resolvers}/f08-*.test.ts',
            'tests/{unit,resolvers}/f07-*.test.ts',
            'tests/{unit,resolvers}/f09-*.test.ts',
            'tests/unit/c05-{panel-admin,transporte-imagen}.test.ts',
            'tests/unit/c08-checker.test.ts',
          ],
        },
      },
    ],
  },
});
