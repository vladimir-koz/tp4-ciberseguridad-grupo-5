import type { ApolloServerOptionsWithTypeDefs, ApolloServerPlugin, BaseContext } from '@apollo/server';
import { ApolloServerErrorCode, unwrapResolverError } from '@apollo/server/errors';
import {
  GraphQLError,
  Kind,
  SchemaMetaFieldDef,
  TypeMetaFieldDef,
  getArgumentValues,
  getNamedType,
  getNullableType,
  getVariableValues,
  isCompositeType,
  isInterfaceType,
  isListType,
  isObjectType,
  type ASTVisitor,
  type DocumentNode,
  type FieldNode,
  type FragmentDefinitionNode,
  type GraphQLCompositeType,
  type GraphQLField,
  type GraphQLFormattedError,
  type GraphQLSchema,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql';
import { MENSAJE_LIMITE_LOGIN, rateLimitLogin, type IntentoLogin } from '../services/limite-intentos-login';
import type { ContextoGraphQL } from './contexto';
import { LIMIT_POR_DEFECTO, MENSAJE_PAGINACION, esquemaPaginacion } from './validaciones/paginacion';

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

const MAXIMO_ALIAS = 5;
const MENSAJE_LIMITE_ALIAS = 'La consulta supera el límite de alias permitido.';

/** Cuenta alias de la operación seleccionada, hasta el primer valor fuera del límite. */
export function contarAlias({ documento, operacion }: Pick<EntradaCosto, 'documento' | 'operacion'>): number {
  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.FRAGMENT_DEFINITION) fragments.set(definicion.name.value, definicion);
  }
  const memoria = new Map<string, number>();
  const enCurso = new Set<string>();

  function contarFragment(nombre: string): number {
    const guardado = memoria.get(nombre);
    if (guardado !== undefined) return guardado;
    const fragmento = fragments.get(nombre);
    if (!fragmento || enCurso.has(nombre)) return 0;

    enCurso.add(nombre);
    const alias = contarSeleccion(fragmento.selectionSet);
    enCurso.delete(nombre);
    memoria.set(nombre, alias);
    return alias;
  }

  function contarSeleccion(seleccion: SelectionSetNode): number {
    let alias = 0;
    for (const nodo of seleccion.selections) {
      if (nodo.kind === Kind.FRAGMENT_SPREAD) {
        alias += contarFragment(nodo.name.value);
      } else {
        if (nodo.kind === Kind.FIELD && nodo.alias) alias++;
        if (nodo.selectionSet && alias <= MAXIMO_ALIAS) alias += contarSeleccion(nodo.selectionSet);
      }
      if (alias > MAXIMO_ALIAS) return MAXIMO_ALIAS + 1;
    }
    return alias;
  }

  return contarSeleccion(operacion.selectionSet);
}

// S28 — Presupuesto de costo estimado por operación.
export const COSTO_MAXIMO = 5000;
const MENSAJE_COSTO = 'La consulta supera el costo máximo permitido.';

export interface EntradaCosto {
  esquema: GraphQLSchema;
  documento: DocumentNode;
  operacion: OperationDefinitionNode;
  variables?: Readonly<Record<string, unknown>>;
}

type CampoGraphQL = GraphQLField<unknown, unknown>;
type AlVisitarCampo = (campo: CampoGraphQL, argumentos: Record<string, unknown>) => void;

/** Coacciona las variables de la operación; `undefined` si no son válidas. */
function coaccionarVariables(
  esquema: GraphQLSchema,
  operacion: OperationDefinitionNode,
  variables: Readonly<Record<string, unknown>> | undefined,
): Record<string, unknown> | undefined {
  const resultado = getVariableValues(esquema, operacion.variableDefinitions ?? [], { ...variables });
  return resultado.errors ? undefined : resultado.coerced;
}

function definicionDeCampo(
  esquema: GraphQLSchema,
  tipo: GraphQLCompositeType,
  nodo: FieldNode,
): CampoGraphQL | undefined {
  const nombre = nodo.name.value;
  if (tipo === esquema.getQueryType()) {
    if (nombre === SchemaMetaFieldDef.name) return SchemaMetaFieldDef;
    if (nombre === TypeMetaFieldDef.name) return TypeMetaFieldDef;
  }
  return isObjectType(tipo) || isInterfaceType(tipo) ? tipo.getFields()[nombre] : undefined;
}

/**
 * Recorre la operación y devuelve su costo estimado:
 * costo(campo) = 1 + m × Σ costo(hijos), con m = `limit` efectivo en listas
 * paginadas, LIMIT_POR_DEFECTO en listas sin `limit` y 1 en el resto.
 * `__typename` vale 0, los alias suman por separado y los fragments se
 * expanden; cada fragment nombrado se calcula una vez por petición.
 */
function recorrerOperacion(
  { esquema, documento, operacion }: EntradaCosto,
  variables: Record<string, unknown>,
  alVisitarCampo?: AlVisitarCampo,
): number {
  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.FRAGMENT_DEFINITION) fragments.set(definicion.name.value, definicion);
  }
  const memoria = new Map<string, number>();

  function costoDeSeleccion(seleccion: SelectionSetNode, tipo: GraphQLCompositeType): number {
    let costo = 0;
    for (const nodo of seleccion.selections) {
      if (nodo.kind === Kind.FIELD) {
        costo += costoDeCampo(nodo, tipo);
      } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
        const condicion = nodo.typeCondition ? esquema.getType(nodo.typeCondition.name.value) : tipo;
        if (isCompositeType(condicion)) costo += costoDeSeleccion(nodo.selectionSet, condicion);
      } else {
        costo += costoDeFragment(nodo.name.value);
      }
    }
    return costo;
  }

  function costoDeCampo(nodo: FieldNode, tipo: GraphQLCompositeType): number {
    if (nodo.name.value === '__typename') return 0;
    const campo = definicionDeCampo(esquema, tipo, nodo);
    if (!campo) return 1;

    const argumentos = getArgumentValues(campo, nodo, variables);
    alVisitarCampo?.(campo, argumentos);
    let cardinalidad = 1;
    if (isListType(getNullableType(campo.type))) {
      cardinalidad = typeof argumentos.limit === 'number' ? argumentos.limit : LIMIT_POR_DEFECTO;
    }
    const tipoDelCampo = getNamedType(campo.type);
    const hijos = nodo.selectionSet && isCompositeType(tipoDelCampo)
      ? costoDeSeleccion(nodo.selectionSet, tipoDelCampo)
      : 0;
    return 1 + cardinalidad * hijos;
  }

  function costoDeFragment(nombre: string): number {
    const guardado = memoria.get(nombre);
    if (guardado !== undefined) return guardado;
    const fragmento = fragments.get(nombre);
    const condicion = fragmento && esquema.getType(fragmento.typeCondition.name.value);
    if (!fragmento || !isCompositeType(condicion)) return 0;
    memoria.set(nombre, 0); // Corta ciclos; la validación previa ya los rechaza.
    const costo = costoDeSeleccion(fragmento.selectionSet, condicion);
    memoria.set(nombre, costo);
    return costo;
  }

  const raiz = esquema.getRootType(operacion.operation);
  return raiz ? costoDeSeleccion(operacion.selectionSet, raiz) : 0;
}

/** Costo estimado de la operación seleccionada con sus variables y valores por defecto. */
export function calcularCosto(entrada: EntradaCosto): number {
  const variables = coaccionarVariables(entrada.esquema, entrada.operacion, entrada.variables) ?? {};
  return recorrerOperacion(entrada, variables);
}

function rechazoPrevio(mensaje: string, codigo: string): GraphQLError {
  return new GraphQLError(mensaje, { extensions: { code: codigo, http: { status: 400 } } });
}

/**
 * Antes de ejecutar, valida alias, paginación y presupuesto de costo, en ese
 * orden. Si las variables no se pueden coaccionar, deja actuar a Apollo:
 * Apollo responde después `BAD_USER_INPUT` con HTTP 400.
 */
export function pluginLimiteDeCosto<TContexto extends BaseContext>(): ApolloServerPlugin<TContexto> {
  return {
    async requestDidStart() {
      return {
        async didResolveOperation({ schema, document, operation, request }) {
          if (!operation) return;
          const variables = coaccionarVariables(schema, operation, request.variables);
          if (!variables) return;

          const entrada = { esquema: schema, documento: document, operacion: operation };
          if (contarAlias(entrada) > MAXIMO_ALIAS) {
            throw rechazoPrevio(MENSAJE_LIMITE_ALIAS, 'TOO_MANY_REQUESTS');
          }
          const costo = recorrerOperacion(entrada, variables, (campo, argumentos) => {
            if (!campo.args.some(({ name }) => name === 'limit' || name === 'offset')) return;
            if (!esquemaPaginacion.safeParse({ limit: argumentos.limit, offset: argumentos.offset }).success) {
              throw rechazoPrevio(MENSAJE_PAGINACION, 'BAD_USER_INPUT');
            }
          });
          if (costo > COSTO_MAXIMO) throw rechazoPrevio(MENSAJE_COSTO, 'TOO_MANY_REQUESTS');
        },
      };
    },
  };
}

/** Ejecuta un intento en el presupuesto compartido. El bloqueo es un error del campo. */
export async function ejecutarIntentoLoginGraphQL<T>(
  contexto: Pick<ContextoGraphQL, 'req'>,
  intento: IntentoLogin<T>,
): Promise<T> {
  const decision = await rateLimitLogin(contexto.req.ip, intento);
  if (decision.estado === 'bloqueado') {
    throw new GraphQLError(MENSAJE_LIMITE_LOGIN, { extensions: { code: 'TOO_MANY_REQUESTS' } });
  }
  return decision.valor;
}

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
