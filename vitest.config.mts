import { defineConfig } from 'vitest/config';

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
        test: {
          name: 'unitarios',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'resolvers',
          include: ['tests/resolvers/**/*.test.ts'],
        },
      },
      {
        test: {
          ...opcionesHttp,
          name: 'http',
          include: [
            'tests/productos.test.ts',
            'tests/pedidos.test.ts',
            'tests/auth.test.ts',
            'tests/reportes.test.ts',
            'tests/integration/**/*.test.ts',
          ],
        },
      },
      {
        test: {
          ...opcionesHttp,
          name: 'seguridad',
          include: [
            'tests/seguridad*.test.ts',
            'tests/integration/s2[5-9]-*.test.ts',
            'tests/integration/s3[0-2]-*.test.ts',
          ],
        },
      },
      {
        test: {
          name: 'seguridad-graphql',
          include: [
            'tests/{unit,resolvers}/s2[5-9]-*.test.ts',
            'tests/{unit,resolvers}/s3[0-2]-*.test.ts',
          ],
        },
      },
    ],
  },
});
