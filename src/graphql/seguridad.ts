import type { ApolloServerOptionsWithTypeDefs, BaseContext } from '@apollo/server';
import { ApolloServerErrorCode, unwrapResolverError } from '@apollo/server/errors';
import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type GraphQLFormattedError,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql';

// S27 — Profundidad máxima de un documento: el campo raíz es el nivel 1.
export const PROFUNDIDAD_MAXIMA = 6;
const MENSAJE_PROFUNDIDAD = 'La consulta supera la profundidad máxima permitida.';

/**
 * Regla de validación que rechaza las operaciones con más de `maximo` niveles
 * de campos. Los fragments nombrados e inline se expanden sin sumar niveles,
 * `__typename` no suma y los alias no cambian la cuenta.
 *
 * La medición se corta apenas supera el máximo, así que la recursión sobre
 * campos queda acotada a `maximo + 1` niveles. Cada fragment se mide una sola
 * vez por nivel disponible (memoización) y un fragment que ya está en curso
 * vale 0: un ciclo no puede colgar la validación aunque esta regla corra junto
 * con `NoFragmentCyclesRule`, que es la que rechaza el ciclo.
 */
export function limiteDeProfundidad(maximo: number): ValidationRule {
  return (contexto: ValidationContext): ASTVisitor => {
    const memoria = new Map<string, number>();
    const enCurso = new Set<string>();

    // Devuelve la profundidad de la selección, como mucho `disponible + 1`.
    function medir(seleccion: SelectionSetNode, disponible: number): number {
      let maxima = 0;
      for (const nodo of seleccion.selections) {
        let profundidad = 0;
        if (nodo.kind === Kind.FIELD) {
          if (nodo.name.value !== '__typename') {
            profundidad = disponible === 0 || !nodo.selectionSet
              ? 1
              : 1 + medir(nodo.selectionSet, disponible - 1);
          }
        } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
          profundidad = medir(nodo.selectionSet, disponible);
        } else {
          profundidad = medirFragment(nodo.name.value, disponible);
        }
        maxima = Math.max(maxima, profundidad);
        if (maxima > disponible) break;
      }
      return maxima;
    }

    function medirFragment(nombre: string, disponible: number): number {
      const clave = `${nombre}:${disponible}`;
      const guardada = memoria.get(clave);
      if (guardada !== undefined) return guardada;
      const fragmento = contexto.getFragment(nombre);
      if (!fragmento || enCurso.has(nombre)) return 0;

      enCurso.add(nombre);
      const profundidad = medir(fragmento.selectionSet, disponible);
      enCurso.delete(nombre);
      memoria.set(clave, profundidad);
      return profundidad;
    }

    return {
      OperationDefinition(operacion) {
        if (medir(operacion.selectionSet, maximo) > maximo) {
          contexto.reportError(new GraphQLError(MENSAJE_PROFUNDIDAD, { nodes: [operacion] }));
        }
        return false;
      },
    };
  };
}

type OpcionesDeValidacion = Required<
  Pick<ApolloServerOptionsWithTypeDefs<BaseContext>, 'validationRules' | 'maxRecursiveSelections'>
>;

/**
 * Opciones de validación compartidas por la fábrica y los tests de resolvers.
 * `maxRecursiveSelections` hace que Apollo ejecute estas reglas en una segunda
 * pasada, solo sobre documentos que ya pasaron las reglas estándar.
 */
export const opcionesDeValidacion: OpcionesDeValidacion = {
  validationRules: [limiteDeProfundidad(PROFUNDIDAD_MAXIMA)],
  maxRecursiveSelections: true,
};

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
