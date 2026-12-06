import { ApolloServerErrorCode, unwrapResolverError } from '@apollo/server/errors';
import { GraphQLError, type GraphQLFormattedError } from 'graphql';

const mensajesDeProtocolo = new Map<string, string>([
  [ApolloServerErrorCode.GRAPHQL_PARSE_FAILED, 'El documento GraphQL tiene errores de sintaxis.'],
  [ApolloServerErrorCode.GRAPHQL_VALIDATION_FAILED, 'El documento GraphQL no es válido para el esquema.'],
  [ApolloServerErrorCode.BAD_REQUEST, 'La solicitud GraphQL no es válida.'],
  [ApolloServerErrorCode.OPERATION_RESOLUTION_FAILURE, 'No se pudo seleccionar la operación GraphQL.'],
  [ApolloServerErrorCode.PERSISTED_QUERY_NOT_FOUND, 'No se encontró la consulta persistida.'],
  [ApolloServerErrorCode.PERSISTED_QUERY_NOT_SUPPORTED, 'Las consultas persistidas no están habilitadas.'],
]);

// Los resolvers pueden emitir GraphQLError con un código conocido y un mensaje público.
const codigosPublicos = new Set([
  ApolloServerErrorCode.BAD_USER_INPUT,
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'TOO_MANY_REQUESTS',
]);

export function formatError(formateado: GraphQLFormattedError, original: unknown): GraphQLFormattedError {
  const codigo = formateado.extensions?.code;
  const { path, locations } = formateado;
  let mensaje: string | undefined;

  if (typeof codigo === 'string') {
    mensaje = mensajesDeProtocolo.get(codigo);
    const error = unwrapResolverError(original);
    if (
      error instanceof GraphQLError
      && error.extensions.code === codigo
      && codigosPublicos.has(codigo)
      && (path || !error.originalError)
    ) {
      mensaje = error.message;
    } else if (codigo === ApolloServerErrorCode.BAD_USER_INPUT) {
      mensaje = 'El dato indicado no es válido.';
    }
    if (mensaje !== undefined) {
      return { message: mensaje, path, locations, extensions: { code: codigo } };
    }
  }

  return {
    message: 'Ocurrió un error interno.',
    path,
    locations,
    extensions: { code: ApolloServerErrorCode.INTERNAL_SERVER_ERROR },
  };
}
