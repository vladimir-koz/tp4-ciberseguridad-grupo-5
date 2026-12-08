import { GraphQLError, parse } from 'graphql';
import { expect, test } from 'vitest';
import { formatError } from '../../src/graphql/seguridad';

const detalles = {
  stacktrace: ['traza-sintetica-s31'],
  sql: 'SELECT MARCADOR_INTERNO_S31',
  privateValue: 'valor-sintetico-s31',
};
const nodos = parse('{ yo { usuario } }').definitions;

test.each([
  {
    caso: 'protocolo',
    codigo: 'GRAPHQL_PARSE_FAILED',
    mensajeOriginal: 'Sintaxis inválida: valor-sintetico-s31',
    mensajePublico: 'El documento GraphQL tiene errores de sintaxis.',
  },
  {
    caso: 'dominio con ruta',
    codigo: 'BAD_USER_INPUT',
    mensajeOriginal: 'La cantidad debe ser un entero entre 1 y 20.',
    mensajePublico: 'La cantidad debe ser un entero entre 1 y 20.',
    ruta: ['crearPedido'],
  },
  {
    caso: 'control previo sin ruta',
    codigo: 'TOO_MANY_REQUESTS',
    mensajeOriginal: 'La consulta supera el costo máximo permitido.',
    mensajePublico: 'La consulta supera el costo máximo permitido.',
  },
  {
    caso: 'fallo inesperado con código privado',
    codigo: 'DETALLE_PRIVADO',
    mensajeOriginal: 'Falló SELECT MARCADOR_INTERNO_S31',
    mensajePublico: 'Ocurrió un error interno.',
    codigoPublico: 'INTERNAL_SERVER_ERROR',
    ruta: ['yo'],
  },
])('S31-CA-02 conserva solo información pública para $caso', ({
  codigo, mensajeOriginal, mensajePublico, codigoPublico = codigo, ruta,
}) => {
  const original = new GraphQLError(mensajeOriginal, {
    nodes: nodos,
    path: ruta,
    extensions: { ...detalles, code: codigo },
  });
  const publico = formatError(original.toJSON(), original);

  expect(JSON.parse(JSON.stringify(publico))).toStrictEqual({
    message: mensajePublico,
    locations: [{ line: 1, column: 1 }],
    ...(ruta ? { path: ruta } : {}),
    extensions: { code: codigoPublico },
  });
});
