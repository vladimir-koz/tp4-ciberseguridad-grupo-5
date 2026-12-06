import { existsSync } from 'node:fs';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';
import { expect, test } from 'vitest';

test('F01-CA-05 conserva errores esperados y enmascara fallos internos', async () => {
  expect(existsSync('src/graphql/seguridad.ts'), 'Falta el formateador público de errores GraphQL').toBe(true);
  const rutaSeguridad = '../../src/graphql/seguridad';
  const { formatError } = await import(rutaSeguridad) as {
    formatError: (formateado: GraphQLFormattedError, original: unknown) => GraphQLFormattedError;
  };
  const detalles = { stacktrace: ['traza-interna'], sql: 'SELECT detalle_interno' };
  const esperado = new GraphQLError('El dato indicado no es válido.', {
    path: ['yo'], extensions: { code: 'BAD_USER_INPUT', ...detalles },
  });
  const inesperado = new GraphQLError('Fallo interno: SELECT detalle_interno', {
    path: ['yo'], extensions: { code: 'INTERNAL_SERVER_ERROR', ...detalles },
  });

  expect(formatError(esperado.toJSON(), esperado)).toEqual({
    message: 'El dato indicado no es válido.', path: ['yo'], extensions: { code: 'BAD_USER_INPUT' },
  });
  expect(formatError(inesperado.toJSON(), inesperado)).toEqual({
    message: 'Ocurrió un error interno.', path: ['yo'], extensions: { code: 'INTERNAL_SERVER_ERROR' },
  });
});
