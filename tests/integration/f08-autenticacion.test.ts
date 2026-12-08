import bcrypt from 'bcryptjs';
import express, { type Express } from 'express';
import request, { type Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import * as db from '../../src/db';
import * as seguridad from '../../src/graphql/seguridad';
import * as sesion from '../../src/middleware/sesion';
import * as usuarios from '../../src/services/usuarios.service';

const { entorno } = vi.hoisted(() => ({ entorno: { nodeEnv: 'development' } }));
vi.mock(import('../../src/config'), async (importOriginal) => ({
  default: {
    ...(await importOriginal()).default,
    get nodeEnv() { return entorno.nodeEnv; },
  },
}));

const cuenta = ' f08_cuenta ';
const clave = ' contraseña de fixture ';
const otraCuenta = 'f08_otra';
const incorrecta = 'incorrecta de fixture';
const host = 'origen.test';
const origen = `http://${host}`;
const login = 'mutation Acceso($u: String!, $p: String!) { login(usuario: $u, contrasena: $p) { id usuario rol nombre } }';
const consulta = 'query Identidad { yo { id usuario rol nombre } }';
const logout = 'mutation Salida { logout }';
const mensajeCredenciales = 'Usuario o contraseña incorrectos.';
const mensajeLimite = 'Demasiados intentos fallidos. Probá de nuevo en unos minutos.';
const datos = { u: cuenta, p: clave };
const otra = { u: otraCuenta, p: clave };

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let app: Express;
let idCuenta: number;
let idOtra: number;
let idProducto: number;
let hash: string;
let caso = 0;

function conIp(aplicacion: Express): Express {
  const ip = `192.0.2.${++caso}`;
  return express().use((req, _res, next) => {
    // IP fija de la fixture para compartir cuota entre transportes solo dentro del caso.
    Object.defineProperty(req, 'ip', { value: ip, configurable: true });
    next();
  }).use(aplicacion);
}

beforeAll(async () => {
  hash = await bcrypt.hash(clave, 4);
  const { rows: [primera, segunda] } = await db.query<{ id: number }>(
    'INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $3, $4, $5), ($2, $3, $6, $7) RETURNING id',
    [cuenta, otraCuenta, hash, 'barista', 'Fixture F08', 'cliente', null],
  );
  idCuenta = primera.id;
  idOtra = segunda.id;
  const { rows: [producto] } = await db.query<{ id: number }>(
    'INSERT INTO productos (nombre, tipo, precio_base) VALUES ($1, $2, $3) RETURNING id',
    ['Fixture CSRF F08', 'pasteleria', 2500],
  );
  idProducto = producto.id;
  aplicacion = await crearAplicacion();
});

beforeEach(() => { app = conIp(aplicacion.app); });
afterEach(() => {
  sesion.sesiones.clear();
  vi.restoreAllMocks();
});
afterAll(async () => { await aplicacion?.cerrar(); });

type Cliente = ReturnType<typeof request.agent>;

function graphql(cliente: Cliente, operationName: string, query: string, variables: Record<string, unknown> = {}) {
  return cliente.post('/graphql').set('Host', host).set('Origin', origen).send({ operationName, query, variables });
}

function iniciar(cliente: Cliente, variables = datos) {
  return graphql(cliente, 'Acceso', login, variables);
}

function iniciarRest(cliente: Cliente, username = cuenta, password = clave) {
  return cliente.post('/api/auth/login').set('Host', host).set('Origin', origen).send({ username, password });
}

function cookiesSid(res: Response): string[] {
  const cabecera = res.headers['set-cookie'];
  const cookies = Array.isArray(cabecera) ? cabecera : cabecera ? [cabecera] : [];
  return cookies.filter(cookie => cookie.startsWith('sid='));
}

function sid(res: Response): string {
  const cookies = cookiesSid(res);
  expect(cookies.length).toBe(1);
  return cookies[0].split(';', 1)[0];
}

function DTO(id: number, usuario: string, rol: string, nombre: string | null) {
  return { id: String(id), usuario, rol, nombre };
}

function sinSecretos(res: Response, sensibles: string[]) {
  expect(sensibles.every(valor => !res.text.includes(valor))).toBe(true);
  expect(res.text).not.toMatch(/"(password|contrasena|hash|stacktrace|originalError)"/i);
}

function afirmarError(res: Response, codigo: string, message: string, path = ['login']) {
  expect(res.status).toBe(200);
  expect(res.body.data).toBeNull();
  expect(res.body.errors).toHaveLength(1);
  expect(res.body.errors[0]).toMatchObject({ message, path, extensions: { code: codigo } });
  expect(cookiesSid(res).length).toBe(0);
}

test('F08-CA-01 y F08-CA-10 conservan la identidad de una sesión iniciada por REST', async () => {
  const cliente = request.agent(app);
  expect((await iniciarRest(cliente)).status).toBe(200);
  const respuesta = await graphql(cliente, 'Identidad', consulta);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toEqual({ data: { yo: DTO(idCuenta, cuenta, 'BARISTA', 'Fixture F08') } });
  sinSecretos(respuesta, [clave, hash]);
});

test('F08-CA-01 login, yo y logout comparten la sesión con REST y el cierre es idempotente', async () => {
  const cliente = request.agent(app);
  const acceso = await iniciar(cliente);
  expect(acceso.status).toBe(200);
  expect(acceso.body).toEqual({ data: { login: DTO(idCuenta, cuenta, 'BARISTA', 'Fixture F08') } });
  const cookie = sid(acceso);
  const identidad = await graphql(cliente, 'Identidad', consulta);
  expect(identidad.body).toEqual({ data: { yo: acceso.body.data.login } });
  for (const respuesta of [acceso, identidad]) sinSecretos(respuesta, [clave, hash, cookie.slice(4)]);
  expect((await cliente.get('/api/auth/yo')).body).toEqual({
    usuario: { id: idCuenta, username: cuenta, rol: 'barista', nombre: 'Fixture F08' },
  });

  for (let i = 0; i < 2; i++) {
    const cierre = await graphql(cliente, 'Salida', logout);
    expect(cierre.status).toBe(200);
    expect(cierre.body).toEqual({ data: { logout: true } });
    expect(sid(cierre)).toBe('sid=');
  }
  const replay = request.agent(app);
  const consultaAnterior = await graphql(replay, 'Identidad', consulta).set('Cookie', cookie);
  expect(consultaAnterior.status).toBe(200);
  expect(consultaAnterior.body).toEqual({ data: { yo: null } });
  expect((await replay.get('/api/auth/yo').set('Cookie', cookie)).status).toBe(401);
});

test('F08-CA-01 permite dos cierres consecutivos sin sesión', async () => {
  const cliente = request.agent(app);
  for (let i = 0; i < 2; i++) {
    const cierre = await graphql(cliente, 'Salida', logout);
    expect(cierre.status).toBe(200);
    expect(cierre.body).toEqual({ data: { logout: true } });
    expect(sid(cierre)).toBe('sid=');
  }
  expect(sesion.sesiones.size).toBe(0);
});

test.each([false, true])('F08-CA-02 ambos errores de credenciales son indistinguibles con sesión previa=%s', async (conSesion) => {
  const cliente = request.agent(app);
  if (conSesion) expect((await iniciarRest(cliente)).status).toBe(200);
  const cantidad = sesion.sesiones.size;
  const sinUsuario = await iniciar(cliente, { u: 'f08_sin_usuario', p: incorrecta });
  const sinClave = await iniciar(cliente, { u: cuenta, p: incorrecta });
  for (const respuesta of [sinUsuario, sinClave]) {
    afirmarError(respuesta, 'UNAUTHENTICATED', mensajeCredenciales);
    sinSecretos(respuesta, [incorrecta, hash, 'f08_sin_usuario']);
  }
  expect(sinUsuario.body).toEqual(sinClave.body);
  expect(sesion.sesiones.size).toBe(cantidad);
  const identidad = await graphql(cliente, 'Identidad', consulta);
  expect(identidad.body).toEqual({ data: { yo: conSesion ? DTO(idCuenta, cuenta, 'BARISTA', 'Fixture F08') : null } });
});

test('F08-CA-03 el login regenera el identificador sin invalidar sesiones independientes', async () => {
  const cliente = request.agent(app);
  const independiente = request.agent(app);
  const previa = sid(await iniciarRest(cliente));
  expect((await iniciarRest(independiente, otraCuenta)).status).toBe(200);
  const acceso = await iniciar(cliente);
  expect(acceso.status).toBe(200);
  const nueva = sid(acceso);
  expect(/^sid=[a-f0-9]{64}$/.test(nueva)).toBe(true);
  expect(nueva !== previa).toBe(true);
  const replay = request.agent(app);
  expect((await graphql(replay, 'Identidad', consulta).set('Cookie', previa)).body).toEqual({ data: { yo: null } });
  expect((await replay.get('/api/auth/yo').set('Cookie', previa)).status).toBe(401);
  expect((await graphql(independiente, 'Identidad', consulta)).body).toEqual({
    data: { yo: DTO(idOtra, otraCuenta, 'CLIENTE', null) },
  });
});

test('F08-CA-04 un segundo login fallido conserva la sesión y la cookie del primer campo', async () => {
  const cliente = request.agent(app);
  const respuesta = await graphql(cliente, 'Serial', `
    mutation Serial($u: String!, $p: String!, $incorrecta: String!) {
      primero: login(usuario: $u, contrasena: $p) { id }
      segundo: login(usuario: $u, contrasena: $incorrecta) { id }
    }
  `, { ...datos, incorrecta });
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.data).toBeNull();
  expect(respuesta.body.errors).toHaveLength(1);
  expect(respuesta.body.errors[0]).toMatchObject({
    path: ['segundo'], message: mensajeCredenciales, extensions: { code: 'UNAUTHENTICATED' },
  });
  expect(/^sid=[a-f0-9]{64}$/.test(sid(respuesta))).toBe(true);
  expect((await graphql(cliente, 'Identidad', consulta)).body).toEqual({
    data: { yo: DTO(idCuenta, cuenta, 'BARISTA', 'Fixture F08') },
  });
});

test.each([
  { campos: 'a: login(usuario: $u, contrasena: $p) { id } b: login(usuario: $otra, contrasena: $p) { id } c: logout', cierre: true },
  { campos: 'a: logout b: login(usuario: $otra, contrasena: $p) { id }', cierre: false },
])('F08-CA-04 emite solo la actualización final de sid en HTTP (%#)', async ({ campos, cierre }) => {
  const cliente = request.agent(express().use((_req, res, next) => {
    res.cookie('fixture_f08', 'preservada');
    next();
  }).use(app));
  const anterior = sid(await iniciarRest(cliente));
  const crearSesion = vi.spyOn(sesion, 'crearSesion');
  const parametros = cierre ? '$u: String!, $otra: String!, $p: String!' : '$otra: String!, $p: String!';
  const resultado = await graphql(cliente, 'Secuencia', `mutation Secuencia(${parametros}) { ${campos} }`, {
    ...datos, otra: otraCuenta,
  });
  expect(resultado.status).toBe(200);
  expect(resultado.body.errors).toBeUndefined();
  expect((sid(resultado) === 'sid=')).toBe(cierre);
  expect(Array.isArray(resultado.headers['set-cookie']) &&
    resultado.headers['set-cookie'].some(cookie => cookie.startsWith('fixture_f08=preservada'))).toBe(true);
  const vivos = crearSesion.mock.results.filter(({ type, value }) => type === 'return' && sesion.sesiones.has(value));
  expect(vivos).toHaveLength(cierre ? 0 : 1);
  expect((await request.agent(app).get('/api/auth/yo').set('Cookie', anterior)).status).toBe(401);
  const identidad = await graphql(cliente, 'Identidad', consulta);
  expect(identidad.body).toEqual({ data: { yo: cierre ? null : DTO(idOtra, otraCuenta, 'CLIENTE', null) } });
});

function afirmarAtributos(respuesta: Response, seguro: boolean, expira: boolean) {
  const cookies = cookiesSid(respuesta);
  expect(cookies.length).toBe(1);
  const [, ...atributos] = cookies[0].split('; ');
  expect(atributos).toEqual(expect.arrayContaining(['Path=/', 'HttpOnly', 'SameSite=Lax']));
  expect(atributos.includes('Secure')).toBe(seguro);
  if (expira) {
    const vencimiento = atributos.find(valor => valor.startsWith('Expires='));
    expect(Date.parse(vencimiento?.slice(8) ?? '')).toBeLessThan(Date.now());
    expect(atributos.includes('Max-Age=28800')).toBe(false);
    expect(sid(respuesta)).toBe('sid=');
  } else {
    expect(atributos).toContain('Max-Age=28800');
  }
}

test('F08-CA-05 conserva los atributos de alta y borrado en desarrollo', async () => {
  const cliente = request.agent(app);
  const acceso = await iniciar(cliente);
  expect(acceso.status).toBe(200);
  afirmarAtributos(acceso, false, false);
  afirmarAtributos(await graphql(cliente, 'Salida', logout), false, true);
});

test.each(['REST', 'GraphQL'])('F08-CA-06 comparte los cinco fallos entre transportes empezando por %s', async (primero) => {
  const cliente = request.agent(app);
  const autenticar = vi.spyOn(usuarios, 'autenticar');
  const adaptar = vi.spyOn(seguridad, 'ejecutarIntentoLoginGraphQL');
  const conAlias = `
    mutation Intentos($u: String!, $p: String!) {
      fallido: login(usuario: $u, contrasena: $p) { id }
      omitido: login(usuario: $u, contrasena: $p) { id }
    }
  `;
  async function falloGraphQL() {
    const antes = autenticar.mock.calls.length;
    const respuesta = await graphql(cliente, 'Intentos', conAlias, { u: cuenta, p: incorrecta });
    afirmarError(respuesta, 'UNAUTHENTICATED', mensajeCredenciales, ['fallido']);
    expect(autenticar.mock.calls.length).toBe(antes + 1);
  }
  async function falloRest() {
    expect((await iniciarRest(cliente, cuenta, incorrecta)).status).toBe(401);
  }

  if (primero === 'REST') await falloRest();
  else await falloGraphQL();
  expect((await iniciar(cliente)).status).toBe(200);
  await falloGraphQL();
  await falloRest();
  await falloGraphQL();
  if (primero === 'REST') await falloGraphQL();
  else await falloRest();
  const antes = autenticar.mock.calls.length;
  const intentosGraphQL = adaptar.mock.calls.length;
  const bloqueada = await iniciar(cliente);
  afirmarError(bloqueada, 'TOO_MANY_REQUESTS', mensajeLimite);
  expect(adaptar.mock.calls.length).toBe(intentosGraphQL + 1);
  const rest = await iniciarRest(cliente, cuenta, incorrecta);
  expect(rest.status).toBe(429);
  expect(rest.body).toEqual({ error: mensajeLimite });
  expect(rest.headers['retry-after']).toMatch(/^\d+$/);
  expect(autenticar.mock.calls.length).toBe(antes);
});

test('F08-CA-07 autentica la fixture bcrypt usando parámetros y el texto original', async () => {
  const cliente = request.agent(app);
  const consultaDb = vi.spyOn(db, 'query');
  const autenticar = vi.spyOn(usuarios, 'autenticar');
  const aceptada = await iniciar(cliente);
  expect(aceptada.status).toBe(200);
  expect(aceptada.body).toEqual({ data: { login: DTO(idCuenta, cuenta, 'BARISTA', 'Fixture F08') } });
  expect(autenticar).toHaveBeenCalledExactlyOnceWith(cuenta, clave);
  expect(consultaDb).toHaveBeenCalledWith(expect.stringMatching(/WHERE username = \$1/), [cuenta]);
  const guardado = sesion.sesiones.get(sid(aceptada).slice(4));
  expect(guardado?.usuario).toEqual({ id: idCuenta, username: cuenta, rol: 'barista', nombre: 'Fixture F08' });
  sinSecretos(aceptada, [clave, hash]);
  afirmarError(await iniciar(cliente, { u: cuenta, p: clave.trim() }), 'UNAUTHENTICATED', mensajeCredenciales);
});

test('F08-CA-08 separa coerción y Zod, y reserva solo el intento que alcanza el resolver', async () => {
  const cliente = request.agent(app);
  const autenticar = vi.spyOn(usuarios, 'autenticar');
  const adaptar = vi.spyOn(seguridad, 'ejecutarIntentoLoginGraphQL');
  expect((await iniciarRest(cliente)).status).toBe(200);
  const cantidad = sesion.sesiones.size;
  autenticar.mockClear();

  for (const variables of [{ u: cuenta }, { u: 42, p: clave }, { u: cuenta, p: null }]) {
    const coercion = await graphql(cliente, 'Acceso', login, variables);
    expect(coercion.status).toBe(400);
    expect(coercion.body).not.toHaveProperty('data');
    expect(coercion.body.errors[0]).toMatchObject({
      message: 'El dato indicado no es válido.', extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(adaptar).not.toHaveBeenCalled();
  }
  for (const variables of [{ u: '', p: clave }, { u: cuenta, p: '' }]) {
    const rechazo = await iniciar(cliente, variables);
    afirmarError(rechazo, 'BAD_USER_INPUT', 'El usuario y la contraseña son obligatorios.');
    sinSecretos(rechazo, [clave, hash]);
  }
  expect(adaptar).toHaveBeenCalledTimes(2);
  expect(autenticar).not.toHaveBeenCalled();
  expect(sesion.sesiones.size).toBe(cantidad);
  expect((await graphql(cliente, 'Identidad', consulta)).body.data.yo.usuario).toBe(cuenta);
  for (let i = 0; i < 3; i++) expect((await iniciarRest(cliente, cuenta, incorrecta)).status).toBe(401);
  expect((await iniciarRest(cliente, cuenta, incorrecta)).status).toBe(429);
});

test('F08-CA-10 el transporte rechaza antes de reservar, autenticar o cambiar la sesión', async () => {
  const http = request(app);
  const adaptar = vi.spyOn(seguridad, 'ejecutarIntentoLoginGraphQL');
  const autenticar = vi.spyOn(usuarios, 'autenticar');
  const crear = vi.spyOn(sesion, 'crearSesion');
  const destruir = vi.spyOn(sesion, 'destruirSesion');
  const solicitudes = [
    { peticion: http.get('/graphql').query({ query: logout }), estado: 405, error: 'Método no permitido.' },
    { peticion: http.post('/graphql').set('Host', host).set('Origin', 'http://externo.test').send({ query: login }), estado: 403, error: 'Origen no permitido.' },
    { peticion: http.post('/graphql').send([{ query: logout }]), estado: 400, error: 'Solicitud JSON inválida.' },
    { peticion: http.post('/graphql').send({ query: logout + ' '.repeat(102401) }), estado: 413, error: 'La solicitud supera el límite de tamaño.' },
  ];
  for (const { peticion, estado, error } of solicitudes) {
    const respuesta = await peticion;
    expect(respuesta.status).toBe(estado);
    expect(respuesta.body).toEqual({ error });
    expect(cookiesSid(respuesta).length).toBe(0);
  }
  expect(adaptar).not.toHaveBeenCalled();
  expect(autenticar).not.toHaveBeenCalled();
  expect(crear).not.toHaveBeenCalled();
  expect(destruir).not.toHaveBeenCalled();
});

test('F08-CA-10 el exceso de alias en logout se rechaza sin efectos', async () => {
  const adaptar = vi.spyOn(seguridad, 'ejecutarIntentoLoginGraphQL');
  const autenticar = vi.spyOn(usuarios, 'autenticar');
  const crear = vi.spyOn(sesion, 'crearSesion');
  const destruir = vi.spyOn(sesion, 'destruirSesion');
  const campos = Array.from({ length: 6 }, (_, i) => `a${i}: logout`).join(' ');
  const alias = await graphql(request.agent(app), 'Exceso', `mutation Exceso { ${campos} }`);
  expect.soft(alias.status).toBe(400);
  expect.soft(alias.body).not.toHaveProperty('data');
  expect.soft(alias.body.errors[0]).toMatchObject({
    message: 'La consulta supera el límite de alias permitido.', extensions: { code: 'TOO_MANY_REQUESTS' },
  });
  expect(adaptar).not.toHaveBeenCalled();
  expect(autenticar).not.toHaveBeenCalled();
  expect(crear).not.toHaveBeenCalled();
  expect(destruir).not.toHaveBeenCalled();
});

test('F08-CA-10 un fallo de autenticación publica el error genérico y conserva el estado', async () => {
  const autenticar = vi.spyOn(usuarios, 'autenticar').mockRejectedValue(new Error('Detalle SQL sintético F08'));
  const respuesta = await iniciar(request.agent(app));
  afirmarError(respuesta, 'INTERNAL_SERVER_ERROR', 'Ocurrió un error interno.');
  sinSecretos(respuesta, [clave, hash, 'Detalle SQL sintético F08']);
  expect(autenticar).toHaveBeenCalledOnce();
  expect(sesion.sesiones.size).toBe(0);
});

test.each(['GraphQL', 'REST'])('F08-CA-10 renueva el token CSRF REST tras login y logout por %s', async (transporte) => {
  const cliente = request.agent(app);
  const marca = 'fixture F08 CSRF';
  async function pedirToken() {
    const respuesta = await cliente.get('/api/csrf-token').set('Host', host);
    expect(respuesta.status).toBe(200);
    expect(typeof respuesta.body.token).toBe('string');
    return respuesta.body.token as string;
  }
  async function contarPedidos() {
    const { rows: [fila] } = await db.query<{ cantidad: number }>(
      'SELECT count(*)::int AS cantidad FROM pedidos WHERE cliente = $1', [marca],
    );
    return fila.cantidad;
  }
  function pedir(token: string) {
    return cliente.post('/api/pedidos').set('Host', host).set('Origin', origen).set('X-CSRF-Token', token)
      .send({ mesa: '1', cliente: marca, items: [{ productoId: idProducto, cantidad: 1 }] });
  }
  async function comprobarTransicion(anterior: string) {
    const antes = await contarPedidos();
    const vieja = await pedir(anterior);
    expect(vieja.status).toBe(403);
    expect(vieja.body).toMatchObject({ codigo: 'csrf_invalido' });
    expect(await contarPedidos()).toBe(antes);
    const token = await pedirToken();
    expect(token !== anterior).toBe(true);
    expect((await pedir(token)).status).toBe(201);
    expect(await contarPedidos()).toBe(antes + 1);
  }

  const anonimo = await pedirToken();
  const acceso = await (transporte === 'GraphQL' ? iniciar(cliente) : iniciarRest(cliente));
  expect(acceso.status).toBe(200);
  expect(/^sid=[a-f0-9]{64}$/.test(sid(acceso))).toBe(true);
  await comprobarTransicion(anonimo);

  const autenticado = await pedirToken();
  const cierre = await (transporte === 'GraphQL'
    ? graphql(cliente, 'Salida', logout)
    : cliente.post('/api/auth/logout').set('Host', host).set('Origin', origen).set('X-CSRF-Token', autenticado));
  expect(cierre.status).toBe(200);
  if (transporte === 'GraphQL') expect(cierre.body).toEqual({ data: { logout: true } });
  expect(sid(cierre)).toBe('sid=');
  await comprobarTransicion(autenticado);
});

test('F08-CA-05 alta y borrado de cookie Secure en producción', async () => {
  entorno.nodeEnv = 'production';
  vi.resetModules();
  const { crearAplicacion: crearProduccion } = await import('../../src/app');
  const { pool: poolProduccion } = await import('../../src/db');
  let instancia: Awaited<ReturnType<typeof crearProduccion>> | undefined;
  try {
    instancia = await crearProduccion();
    const cliente = request.agent(conIp(instancia.app));
    const acceso = await iniciar(cliente);
    expect(acceso.status).toBe(200);
    afirmarAtributos(acceso, true, false);
    // Supertest usa HTTP. Se reenvía explícitamente la cookie de fixture para comprobar
    // el borrado Secure sin hacer depender la prueba de HTTPS externo.
    const cierre = await graphql(cliente, 'Salida', logout).set('Cookie', sid(acceso));
    expect(cierre.body).toEqual({ data: { logout: true } });
    afirmarAtributos(cierre, true, true);
  } finally {
    await instancia?.cerrar();
    if (poolProduccion !== db.pool) await poolProduccion.end();
    entorno.nodeEnv = 'development';
  }
});
