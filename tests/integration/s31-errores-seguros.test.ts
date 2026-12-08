import type { ApolloServerOptions, BaseContext } from '@apollo/server';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { Mutation } from '../../src/graphql/resolvers/Mutation';
import { Query } from '../../src/graphql/resolvers/Query';
import { formatError } from '../../src/graphql/seguridad';

const { opcionesApollo } = vi.hoisted(() => ({
  opcionesApollo: new WeakMap<object, {
    hideSchemaDetailsFromClientErrors?: boolean;
    includeStacktraceInErrorResponses?: boolean;
    formatError?: unknown;
  }>(),
}));

vi.mock(import('../../src/config'), async (importOriginal) => ({
  default: { ...(await importOriginal()).default, nodeEnv: 'production' },
}));

vi.mock(import('@apollo/server'), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    ApolloServer: class<TContext extends BaseContext> extends original.ApolloServer<TContext> {
      constructor(opciones: ApolloServerOptions<TContext>) {
        super(opciones);
        opcionesApollo.set(this, {
          hideSchemaDetailsFromClientErrors: opciones.hideSchemaDetailsFromClientErrors,
          includeStacktraceInErrorResponses: opciones.includeStacktraceInErrorResponses,
          formatError: opciones.formatError,
        });
      }
    },
  };
});

const host = 'origen.test';
const consulta = 'query Identidad { yo { usuario } }';
const enumPorVariable = 'query Validar($tipo: TipoProducto!) { productos(filtro: {tipo: $tipo}) { id } }';
const alta = 'mutation Crear($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }';
const mensajeValidacion = 'El documento GraphQL no es válido para el esquema.';
const mensajeCoercion = 'El dato indicado no es válido.';

function espiarResolvers() {
  const { productos, yo } = Query;
  const { crearPedido } = Mutation;
  if (typeof productos !== 'function' || typeof yo !== 'function' || typeof crearPedido !== 'function') {
    throw new Error('La prueba requiere los resolvers de catálogo, identidad y alta.');
  }
  const consultas = Query as { productos: typeof productos; yo: typeof yo };
  const mutaciones = Mutation as { crearPedido: typeof crearPedido };
  return {
    productos: vi.spyOn(consultas, 'productos'),
    crearPedido: vi.spyOn(mutaciones, 'crearPedido'),
    yo: vi.spyOn(consultas, 'yo'),
  };
}

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let resolvers: ReturnType<typeof espiarResolvers>;

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  resolvers = espiarResolvers();
  aplicacion = await crearAplicacion();
});

afterEach(() => vi.clearAllMocks());
afterAll(async () => {
  try {
    await aplicacion?.cerrar();
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  }
});

function enviar(query: string, operationName: string, variables: Record<string, unknown> = {}) {
  return request(aplicacion.app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`)
    .send({ query, operationName, variables });
}

test.each([
  {
    caso: 'campo desconocido',
    query: 'query Validar { productoz { id } }',
    variables: {},
    datosReservados: ['productoz', 'productos'],
    tipo: 'validación',
  },
  {
    caso: 'argumento desconocido',
    query: 'query Validar { productos(limitt: 1) { id } }',
    variables: {},
    datosReservados: ['limitt', 'limit'],
    tipo: 'validación',
  },
  {
    caso: 'enum literal inválido',
    query: 'query Validar { productos(filtro: {tipo: EXPRESOO}) { id } }',
    variables: {},
    datosReservados: ['EXPRESOO', 'EXPRESO'],
    tipo: 'validación',
  },
  {
    caso: 'enum inválido en variables',
    query: enumPorVariable,
    variables: { tipo: 'EXPRESOO' },
    datosReservados: ['EXPRESOO', 'EXPRESO', '$tipo'],
    tipo: 'coerción',
  },
  {
    caso: 'valor inválido anidado en variables',
    query: alta,
    operationName: 'Crear',
    variables: { input: { items: [{ productoId: '1', cantidad: 'MARCADOR_SINTETICO_S31' }] } },
    datosReservados: ['MARCADOR_SINTETICO_S31', 'cantidad', '$input'],
    tipo: 'coerción',
  },
  {
    caso: 'variable requerida omitida',
    query: enumPorVariable,
    variables: {},
    datosReservados: ['$tipo', 'TipoProducto'],
    tipo: 'coerción',
  },
  {
    caso: 'variable requerida nula',
    query: enumPorVariable,
    variables: { tipo: null },
    datosReservados: ['$tipo', 'TipoProducto', 'null'],
    tipo: 'coerción',
  },
])('S31-CA-01 oculta sugerencias y valores en $caso', async ({
  query, operationName = 'Validar', variables, datosReservados, tipo,
}) => {
  const respuesta = await enviar(query, operationName, variables);
  const validacion = tipo === 'validación';
  const codigo = validacion ? 'GRAPHQL_VALIDATION_FAILED' : 'BAD_USER_INPUT';
  const mensaje = validacion ? mensajeValidacion : mensajeCoercion;

  expect(respuesta.status).toBe(400);
  expect(respuesta.body).not.toHaveProperty('data');
  expect(respuesta.body.errors).toHaveLength(1);
  for (const error of respuesta.body.errors) {
    expect(error.message).toBe(mensaje);
    expect(error.extensions).toStrictEqual({ code: codigo });
    expect(Object.keys(error).sort()).toEqual(['extensions', 'locations', 'message']);
  }
  expect(respuesta.text).not.toMatch(/did you mean|quisiste decir|stacktrace|originalError/i);
  for (const dato of [...datosReservados, operationName, query]) {
    expect(respuesta.text).not.toContain(dato);
  }
  expect(resolvers.productos).not.toHaveBeenCalled();
  expect(resolvers.crearPedido).not.toHaveBeenCalled();
  expect(resolvers.yo).not.toHaveBeenCalled();
});

test('S31-CA-02 enmascara un fallo interno durante una consulta real', async () => {
  resolvers.yo.mockImplementationOnce(() => {
    throw new Error('SELECT MARCADOR_INTERNO_S31');
  });
  const respuesta = await enviar(consulta, 'Identidad');

  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toStrictEqual({
    data: { yo: null },
    errors: [{
      message: 'Ocurrió un error interno.',
      locations: [{ line: 1, column: 19 }],
      path: ['yo'],
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    }],
  });
});

test('S31-CA-03 activa la protección nativa en la instancia que construye la fábrica', () => {
  expect(opcionesApollo.get(aplicacion.apollo)?.hideSchemaDetailsFromClientErrors).toBe(true);
});

test('S31-CA-03 mantiene trazas deshabilitadas y el formateador central', () => {
  const opciones = opcionesApollo.get(aplicacion.apollo);
  expect(opciones?.includeStacktraceInErrorResponses).toBe(false);
  expect(opciones?.formatError).toBe(formatError);
});

test('S31-CA-04 ejecuta una operación válida en producción', async () => {
  const respuesta = await enviar(consulta, 'Identidad');

  expect(respuesta.status).toBe(200);
  expect(respuesta.headers['strict-transport-security']).toBe('max-age=31536000');
  expect(respuesta.body).toStrictEqual({ data: { yo: null } });
  expect(resolvers.yo).toHaveBeenCalledOnce();
});

test('S31-CA-04 conserva el error público y la nulabilidad del alta', async () => {
  const respuesta = await enviar(alta, 'Crear', {
    input: { items: [{ productoId: '1', cantidad: 21 }] },
  });

  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toStrictEqual({
    data: null,
    errors: [{
      message: 'La cantidad debe ser un entero entre 1 y 20.',
      locations: [{ line: 1, column: 45 }],
      path: ['crearPedido'],
      extensions: { code: 'BAD_USER_INPUT' },
    }],
  });
  expect(resolvers.crearPedido).toHaveBeenCalledOnce();
});
