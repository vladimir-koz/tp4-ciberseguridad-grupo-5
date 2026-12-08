import { ApolloServer } from '@apollo/server';
import express, { type Express } from 'express';
import { GraphQLError, type GraphQLResolveInfo } from 'graphql';
import request, { type Response } from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { crearRouterGraphQL } from '../../src/graphql/http';
import * as seguridad from '../../src/graphql/seguridad';
import * as usuarios from '../../src/services/usuarios.service';
import type { Usuario } from '../../src/tipos';

const host = 'origen.test';
const bloqueo = 'Demasiados intentos fallidos. Probá de nuevo en unos minutos.';
const credencialesInvalidas = 'Usuario o contraseña incorrectos.';
const usuario: Usuario = {
  id: 500,
  username: 's26_fixture',
  password: 'hash-sintetico',
  rol: 'barista',
  nombre: 'Prueba S26',
  creado_en: new Date(0),
};

type Resultado = { resultado: 'exito' | 'fallo'; valor: boolean };
type Adaptador = (contexto: ContextoGraphQL, intento: () => Promise<Resultado>) => Promise<boolean>;

function adaptadorReal(): Adaptador {
  const { ejecutarIntentoLoginGraphQL } = seguridad as { ejecutarIntentoLoginGraphQL?: Adaptador };
  expect(ejecutarIntentoLoginGraphQL, 'S26 requiere el adaptador GraphQL del presupuesto compartido.').toBeTypeOf('function');
  if (!ejecutarIntentoLoginGraphQL) throw new Error('Falta ejecutarIntentoLoginGraphQL.');
  return ejecutarIntentoLoginGraphQL;
}

function enviarRest(app: Express, password = 'rechazar', origen = `http://${host}`) {
  return request(app).post('/api/auth/login')
    .set('Host', host).set('Origin', origen).send({ username: usuario.username, password });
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

function afirmarCabeceras(respuesta: Response, restantes: number, bloqueada = false) {
  expect(respuesta.headers['ratelimit-policy']).toBe('5;w=900');
  expect(respuesta.headers['ratelimit-limit']).toBe('5');
  expect(respuesta.headers['ratelimit-remaining']).toBe(String(restantes));
  const reinicio = respuesta.headers['ratelimit-reset'];
  expect(reinicio).toMatch(/^\d+$/);
  expect(Number(reinicio)).toBeGreaterThan(0);
  expect(Number(reinicio)).toBeLessThanOrEqual(900);
  expect(Object.keys(respuesta.headers).some((nombre) => nombre.startsWith('x-ratelimit-'))).toBe(false);
  if (bloqueada) {
    expect(respuesta.headers['retry-after']).toMatch(/^\d+$/);
    expect(Math.abs(Number(respuesta.headers['retry-after']) - Number(reinicio))).toBeLessThanOrEqual(1);
  } else {
    expect(respuesta.headers['retry-after']).toBeUndefined();
  }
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

test.each([
  { orden: 'REST primero', ip: '192.0.2.20', restAntes: 2 },
  { orden: 'GraphQL primero', ip: '192.0.2.21', restAntes: 0 },
])('S26-CA-05 comparte el cupo por IP con $orden', async ({ ip, restAntes }) => {
  const autenticarRest = vi.spyOn(usuarios, 'autenticar').mockResolvedValue(null);
  await conEsquemaControlado(ip, adaptadorReal(), async (app, { camposEjecutados, autenticar }) => {
    for (let i = 0; i < restAntes; i++) {
      expect((await enviarRest(app)).status).toBe(401);
    }

    const fallidos = await enviarGraphQL(app, 'uno: anulable(valido: false) dos: anulable(valido: false) tres: anulable(valido: false)');
    expect(fallidos.status).toBe(200);
    expect(fallidos.body.data).toEqual({ uno: null, dos: null, tres: null });
    expect(fallidos.body.errors).toHaveLength(3);
    expect(fallidos.body.errors.map((error: { extensions: { code: string } }) => error.extensions.code))
      .toEqual(['UNAUTHENTICATED', 'UNAUTHENTICATED', 'UNAUTHENTICATED']);
    expect(camposEjecutados).toEqual(['uno', 'dos', 'tres']);
    expect(autenticar).toHaveBeenCalledTimes(3);

    for (let i = restAntes; i < 2; i++) {
      expect((await enviarRest(app)).status).toBe(401);
    }
    expect(autenticarRest).toHaveBeenCalledTimes(2);

    const restBloqueado = await enviarRest(app);
    expect(restBloqueado.status).toBe(429);
    expect(restBloqueado.body).toEqual({ error: bloqueo });
    afirmarCabeceras(restBloqueado, 0, true);
    afirmarBloqueoGraphQL(await enviarGraphQL(app, 'intento: anulable(valido: true)'));

    expect(camposEjecutados).toEqual(['uno', 'dos', 'tres', 'intento']);
    expect(autenticar).toHaveBeenCalledTimes(3);
    expect(autenticarRest).toHaveBeenCalledTimes(2);
  });
});

test('S26-CA-05 comparte la reserva del campo no anulable y omite los posteriores', async () => {
  const autenticarRest = vi.spyOn(usuarios, 'autenticar').mockResolvedValue(null);
  const adaptador = vi.fn(adaptadorReal());
  await conEsquemaControlado('192.0.2.22', adaptador, async (app, { camposEjecutados, autenticar }) => {
    const resultado = await enviarGraphQL(app, 'primero: estricto(valido: false) posterior: anulable(valido: false)');
    expect(resultado.status).toBe(200);
    expect(resultado.body.data).toBeNull();
    expect(resultado.body.errors).toHaveLength(1);
    expect(resultado.body.errors[0]).toMatchObject({ path: ['primero'], extensions: { code: 'UNAUTHENTICATED' } });
    expect(camposEjecutados).toEqual(['primero']);
    expect(adaptador).toHaveBeenCalledOnce();
    expect(autenticar).toHaveBeenCalledOnce();

    for (let i = 0; i < 4; i++) {
      const fallo = await enviarRest(app);
      expect(fallo.status).toBe(401);
      afirmarCabeceras(fallo, 3 - i);
    }
    expect((await enviarRest(app)).status).toBe(429);
    expect(autenticarRest).toHaveBeenCalledTimes(4);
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

test('S26-CA-06 conserva estados, mensajes, sesión y cabeceras del login REST', async () => {
  const autenticar = vi.spyOn(usuarios, 'autenticar')
    .mockImplementation(async (_nombre, password) => password === 'aceptar' ? usuario : null);
  const aplicacion = await crearAplicacion();
  try {
    const origenAjeno = await enviarRest(aplicacion.app, 'rechazar', 'http://externo.test');
    expect(origenAjeno.status).toBe(403);
    expect(origenAjeno.body).toEqual({ error: 'Origen de la petición no permitido.', codigo: 'origen_invalido' });
    expect(origenAjeno.headers['ratelimit-limit']).toBeUndefined();
    expect(origenAjeno.headers['retry-after']).toBeUndefined();
    expect(autenticar).not.toHaveBeenCalled();

    const incompleta = await request(aplicacion.app).post('/api/auth/login')
      .set('Host', host).set('Origin', `http://${host}`).send({ username: usuario.username });
    expect(incompleta.status).toBe(400);
    expect(incompleta.body).toEqual({ error: 'Falta usuario o contraseña.' });
    afirmarCabeceras(incompleta, 4);
    expect(autenticar).not.toHaveBeenCalled();

    const rechazo = await enviarRest(aplicacion.app);
    expect(rechazo.status).toBe(401);
    expect(rechazo.body).toEqual({ error: credencialesInvalidas });
    afirmarCabeceras(rechazo, 3);

    const acceso = await enviarRest(aplicacion.app, 'aceptar');
    expect(acceso.status).toBe(200);
    expect(acceso.body).toEqual({
      mensaje: '¡Bienvenido, Prueba S26!',
      usuario: { id: usuario.id, username: usuario.username, rol: usuario.rol, nombre: usuario.nombre },
    });
    afirmarCabeceras(acceso, 2);
    const cookies = acceso.headers['set-cookie'] as unknown as string[] | undefined;
    const sid = cookies?.find((cookie) => cookie.startsWith('sid='));
    if (!sid) throw new Error('Falta la cookie de sesión del login REST.');
    const [cookie, ...atributos] = sid.split('; ');
    expect(atributos).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Lax']));
    const sesion = await request(aplicacion.app).get('/api/auth/yo').set('Cookie', cookie);
    expect(sesion.status).toBe(200);
    expect(sesion.body).toEqual({ usuario: acceso.body.usuario });

    for (const restante of [2, 1, 0]) {
      const otroFallo = await enviarRest(aplicacion.app);
      expect(otroFallo.status).toBe(401);
      expect(otroFallo.body).toEqual({ error: credencialesInvalidas });
      afirmarCabeceras(otroFallo, restante);
    }
    expect(autenticar).toHaveBeenCalledTimes(5);

    const bloqueado = await enviarRest(aplicacion.app, 'aceptar');
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body).toEqual({ error: bloqueo });
    afirmarCabeceras(bloqueado, 0, true);
    expect(bloqueado.headers['set-cookie']).toBeUndefined();
    expect(autenticar).toHaveBeenCalledTimes(5);
  } finally {
    await aplicacion.cerrar();
  }
});
