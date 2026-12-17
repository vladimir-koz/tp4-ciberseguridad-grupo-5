import { ApolloServer } from '@apollo/server';
import express, { type Express } from 'express';
import { GraphQLError, type GraphQLResolveInfo } from 'graphql';
import request, { type Response } from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { crearRouterGraphQL } from '../../src/graphql/http';
import * as seguridad from '../../src/graphql/seguridad';

const host = 'origen.test';
const bloqueo = 'Demasiados intentos fallidos. Probá de nuevo en unos minutos.';
const credencialesInvalidas = 'Usuario o contraseña incorrectos.';
type Resultado = { resultado: 'exito' | 'fallo'; valor: boolean };
type Adaptador = (contexto: ContextoGraphQL, intento: () => Promise<Resultado>) => Promise<boolean>;

function adaptadorReal(): Adaptador {
  const { ejecutarIntentoLoginGraphQL } = seguridad as { ejecutarIntentoLoginGraphQL?: Adaptador };
  expect(ejecutarIntentoLoginGraphQL, 'S26 requiere el adaptador GraphQL del presupuesto compartido.').toBeTypeOf('function');
  if (!ejecutarIntentoLoginGraphQL) throw new Error('Falta ejecutarIntentoLoginGraphQL.');
  return ejecutarIntentoLoginGraphQL;
}

function enviarGraphQL(app: Express, campos: string) {
  return request(app).post('/graphql').set('Host', host).set('Origin', `http://${host}`)
    .send({ operationName: 'Sintetica', query: `mutation Sintetica { ${campos} }` });
}

async function conEsquemaControlado(
  ip: string,
  adaptador: Adaptador,
  verificar: (app: Express, observar: { camposEjecutados: string[]; autenticar: ReturnType<typeof crearVerificador> }) => Promise<void>,
) {
  const aplicacion = await crearAplicacion();
  const camposEjecutados: string[] = [];
  const autenticar = crearVerificador();
  async function resolver(
    _raiz: unknown, { valido }: { valido: boolean }, contexto: ContextoGraphQL, info: GraphQLResolveInfo,
  ) {
    camposEjecutados.push(String(info.path.key));
    const autorizado = await adaptador(contexto, () => autenticar(valido));
    if (!autorizado) throw new GraphQLError(credencialesInvalidas, { extensions: { code: 'UNAUTHENTICATED' } });
    return true;
  }

  const servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs: `
      type Query { disponible: Boolean }
      type Mutation { anulable(valido: Boolean!): Boolean estricto(valido: Boolean!): Boolean! }
    `,
    resolvers: { Mutation: { anulable: resolver, estricto: resolver } },
    formatError: seguridad.formatError,
    ...seguridad.opcionesDeValidacion,
    plugins: [seguridad.pluginLimiteDeCosto<ContextoGraphQL>()],
  });
  try {
    await servidor.start();
    const app = express();
    // La IP de la fixture se asigna dentro del servidor y no a partir de una cabecera.
    app.use((req, _res, next) => {
      Object.defineProperty(req, 'ip', { value: ip, configurable: true });
      next();
    });
    app.use(crearRouterGraphQL(servidor));
    app.use(aplicacion.app);
    await verificar(app, { camposEjecutados, autenticar });
  } finally {
    try {
      await servidor.stop();
    } finally {
      await aplicacion.cerrar();
    }
  }
}

function crearVerificador() {
  return vi.fn(async (valido: boolean): Promise<Resultado> => ({
    resultado: valido ? 'exito' : 'fallo',
    valor: valido,
  }));
}

function afirmarBloqueoGraphQL(respuesta: Response) {
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.data).toEqual({ intento: null });
  expect(respuesta.body.errors).toHaveLength(1);
  expect(respuesta.body.errors[0]).toMatchObject({
    message: bloqueo, path: ['intento'], extensions: { code: 'TOO_MANY_REQUESTS' },
  });
}

afterEach(() => vi.restoreAllMocks());

test('S26-CA-05 varios alias agotan el presupuesto de la IP entre operaciones', async () => {
  await conEsquemaControlado('192.0.2.20', adaptadorReal(), async (app, { camposEjecutados, autenticar }) => {
    const fallidos = await enviarGraphQL(app, 'uno: anulable(valido: false) dos: anulable(valido: false) tres: anulable(valido: false)');
    expect(fallidos.status).toBe(200);
    expect(fallidos.body.data).toEqual({ uno: null, dos: null, tres: null });
    expect(fallidos.body.errors.map((error: { extensions: { code: string } }) => error.extensions.code))
      .toEqual(['UNAUTHENTICATED', 'UNAUTHENTICATED', 'UNAUTHENTICATED']);
    const siguientes = await enviarGraphQL(app, 'cuatro: anulable(valido: false) cinco: anulable(valido: false)');
    expect(siguientes.body.errors).toHaveLength(2);
    afirmarBloqueoGraphQL(await enviarGraphQL(app, 'intento: anulable(valido: true)'));
    expect(camposEjecutados).toEqual(['uno', 'dos', 'tres', 'cuatro', 'cinco', 'intento']);
    expect(autenticar).toHaveBeenCalledTimes(5);
  });
});

test('S26-CA-05 el esquema de prueba ejecuta solo campos alcanzados tras un error no anulable', async () => {
  const adaptadorControlado = vi.fn<Adaptador>(async (_contexto, intento) => (await intento()).valor);
  await conEsquemaControlado('192.0.2.23', adaptadorControlado, async (app, { camposEjecutados, autenticar }) => {
    const resultado = await enviarGraphQL(app, 'primero: estricto(valido: false) posterior: anulable(valido: true)');
    expect(resultado.status).toBe(200);
    expect(resultado.body.data).toBeNull();
    expect(resultado.body.errors).toHaveLength(1);
    expect(resultado.body.errors[0]).toMatchObject({ path: ['primero'], extensions: { code: 'UNAUTHENTICATED' } });
    expect(camposEjecutados).toEqual(['primero']);
    expect(adaptadorControlado).toHaveBeenCalledOnce();
    expect(autenticar).toHaveBeenCalledExactlyOnceWith(false);
  });
});
