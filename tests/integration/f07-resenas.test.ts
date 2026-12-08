import { ApolloServer, HeaderMap } from '@apollo/server';
import bcrypt from 'bcryptjs';
import request, { type Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import * as db from '../../src/db';
import type { ContextoGraphQL } from '../../src/graphql/contexto';
import { revocarSesionesDeUsuario, sesiones } from '../../src/middleware/sesion';
import * as comentarios from '../../src/services/comentarios.service';

const { entorno } = vi.hoisted(() => ({ entorno: { nodeEnv: 'test' } }));
vi.mock(import('../../src/config'), async (importOriginal) => ({
  default: { ...(await importOriginal()).default, get nodeEnv() { return entorno.nodeEnv; } },
}));

const host = 'origen.test';
const origen = `http://${host}`;
const admin = 'f07_admin';
const cliente = 'f07_cliente';
const clave = 'clave de fixture F07';
const fecha = '2026-02-03T12:00:00.000Z';
const texto = '  Café <em>reseña</em> ☕  ';
const login = 'mutation Acceso($u: String!, $p: String!) { login(usuario: $u, contrasena: $p) { id usuario rol } }';
const alta = 'mutation Alta($texto: String!, $puntaje: Int!) { crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn } }';
const baja = 'mutation Baja($id: ID!) { eliminarResena(id: $id) }';
const pagina = 'query Pagina($limit: Int, $offset: Int) { resenas(limit: $limit, offset: $offset) { id } }';
const mensajePaginacion = 'Los parámetros de paginación están fuera del rango permitido.';
const mensajeEntrada = 'La reseña debe tener un texto de 1 a 500 caracteres válido y un puntaje entero de 1 a 5.';

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
let idCliente: number;

beforeAll(async () => {
  const hash = await bcrypt.hash(clave, 4);
  const { rows } = await db.query<{ id: number; username: string }>(
    'INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $3, $4, $5), ($2, $3, $6, $7) RETURNING id, username',
    [admin, cliente, hash, 'admin', 'Administración F07', 'cliente', 'Cliente visible F07'],
  );
  idCliente = rows.find(fila => fila.username === cliente)!.id;
  aplicacion = await crearAplicacion();
});

afterEach(async () => {
  sesiones.clear();
  vi.restoreAllMocks();
  await db.query('DELETE FROM comentarios');
});
afterAll(async () => { await aplicacion?.cerrar(); });

function graphql(
  query: string,
  variables: Record<string, unknown> = {},
  cookie?: string,
  app = aplicacion.app,
) {
  const peticion = request(app).post('/graphql').set('Host', host).set('Origin', origen);
  if (cookie) peticion.set('Cookie', cookie);
  return peticion.send({ query, variables });
}

async function iniciar(usuario: string, app = aplicacion.app): Promise<string> {
  const respuesta = await graphql(login, { u: usuario, p: clave }, undefined, app);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  const cabeceras = respuesta.headers['set-cookie'];
  const sid = Array.isArray(cabeceras) ? cabeceras.find(cookie => cookie.startsWith('sid=')) : undefined;
  expect(sid).toBeDefined();
  return sid!.split(';', 1)[0];
}

async function insertarResena() {
  const { rows: [fila] } = await db.query<{ id: number }>(
    'INSERT INTO comentarios (autor, texto, calificacion, creado_en) VALUES ($1, $2, $3, $4) RETURNING id',
    [cliente, texto, 4, fecha],
  );
  return fila.id;
}

async function reseñasGuardadas() {
  const { rows } = await db.query<{ autor: string | null; texto: string | null; calificacion: number | null }>(
    'SELECT autor, texto, calificacion FROM comentarios ORDER BY id',
  );
  return rows;
}

function errorEjecucion(respuesta: Response, code: string, message: string, campo: string) {
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.data).toBeNull();
  expect(respuesta.body.errors).toHaveLength(1);
  expect(respuesta.body.errors[0]).toMatchObject({ message, path: [campo], extensions: { code } });
  expect(respuesta.body.errors[0].extensions).toEqual({ code });
}

test('F07-CA-01 consulta pública proyecta una reseña SQL nula y otra completa', async () => {
  const id = await insertarResena();
  const { rows: [historica] } = await db.query<{ id: number }>(
    'INSERT INTO comentarios (autor, texto, calificacion, creado_en) VALUES (NULL, NULL, NULL, NULL) RETURNING id',
  );
  const respuesta = await graphql('query Historicas { resenas { id autor texto puntaje creadaEn } }');
  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toEqual({
    data: { resenas: [
      { id: String(historica.id), autor: null, texto: null, puntaje: null, creadaEn: null },
      { id: String(id), autor: cliente, texto, puntaje: 4, creadaEn: fecha },
    ] },
  });
});

test('F07-CA-02 crea con el autor de sesión y guarda texto original y fecha', async () => {
  const cookie = await iniciar(cliente);
  const respuesta = await graphql(alta, { texto, puntaje: 5 }, cookie);
  const { rows } = await db.query<{ id: number; autor: string; texto: string; calificacion: number; creado_en: Date }>(
    'SELECT id, autor, texto, calificacion, creado_en FROM comentarios',
  );
  expect.soft(rows).toHaveLength(1);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  const [fila] = rows;
  expect(fila).toMatchObject({ autor: cliente, texto, calificacion: 5 });
  expect(respuesta.body.data.crearResena).toEqual({
    id: String(fila.id), autor: cliente, texto, puntaje: 5, creadaEn: fila.creado_en.toISOString(),
  });
});

test('F07-CA-04 ADMIN borra en PostgreSQL y recibe NOT_FOUND si repite', async () => {
  const cookie = await iniciar(admin);
  const id = await insertarResena();
  const primera = await graphql(baja, { id: String(id) }, cookie);
  expect(primera.status).toBe(200);
  expect(primera.body).toEqual({ data: { eliminarResena: true } });
  expect(await reseñasGuardadas()).toEqual([]);
  errorEjecucion(await graphql(baja, { id: String(id) }, cookie), 'NOT_FOUND', 'Reseña no encontrada.', 'eliminarResena');
});

describe('paginación de reseñas', () => {
  let ids: string[];

  beforeEach(async () => {
    const { rows } = await db.query<{ id: number }>(`
      INSERT INTO comentarios (texto, creado_en)
      SELECT $1, CASE WHEN n % 2 = 0 THEN $2::timestamptz ELSE NULL END
      FROM generate_series(1, 55) AS numeros(n)
      RETURNING id
    `, ['Fixture de paginación F07', fecha]);
    ids = rows.map(({ id }) => id).sort((primero, segundo) => segundo - primero).map(String);
  });

  test('F07-CA-05 páginas consecutivas son estables y se ejecutan en PostgreSQL con parámetros', async () => {
    const consulta = vi.spyOn(db.pool, 'query');
    const primera = await graphql(pagina, { limit: 20, offset: 0 });
    const segunda = await graphql(pagina, { limit: 20, offset: 20 });
    for (const [respuesta, offset] of [[primera, 0], [segunda, 20]] as const) {
      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ data: { resenas: ids.slice(offset, offset + 20).map(id => ({ id })) } });
      expect(consulta).toHaveBeenCalledWith(expect.stringMatching(/FROM\s+comentarios\s+ORDER BY\s+id\s+DESC\s+LIMIT\s+\$1\s+OFFSET\s+\$2/i), [20, offset]);
    }
    expect(consulta).toHaveBeenCalledTimes(2);
  });

  test.each([
    { caso: 'omitidos', variables: {}, desde: 0, cantidad: 20 },
    { caso: 'nulos', variables: { limit: null, offset: null }, desde: 0, cantidad: 20 },
    { caso: 'límite mínimo', variables: { limit: 1, offset: 0 }, desde: 0, cantidad: 1 },
    { caso: 'límite máximo', variables: { limit: 50, offset: 0 }, desde: 0, cantidad: 50 },
    { caso: 'desplazamiento máximo', variables: { limit: 50, offset: 10000 }, desde: 10000, cantidad: 50 },
  ])('F07-CA-05 acepta argumentos $caso', async ({ variables, desde, cantidad }) => {
    const respuesta = await graphql(pagina, variables);
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      data: { resenas: ids.slice(desde, desde + cantidad).map(id => ({ id })) },
    });
  });
});

test.each([
  { caso: 'limit cero literal', query: 'query Pagina { resenas(limit: 0) { id } }', variables: {} },
  { caso: 'offset negativo literal', query: 'query Pagina { resenas(offset: -1) { id } }', variables: {} },
  { caso: 'limit 51 por variable', query: pagina, variables: { limit: 51 } },
  { caso: 'offset 10001 por variable', query: pagina, variables: { offset: 10001 } },
])('F07-CA-05 rechaza $caso antes de consultar', async ({ query, variables }) => {
  const listar = vi.spyOn(comentarios, 'listar');
  const respuesta = await graphql(query, variables);
  expect(listar).not.toHaveBeenCalled();
  expect(respuesta.status).toBe(400);
  expect(respuesta.body.data).toBeUndefined();
  expect(respuesta.body.errors).toHaveLength(1);
  expect(respuesta.body.errors[0]).toMatchObject({ message: mensajePaginacion, extensions: { code: 'BAD_USER_INPUT' } });
  expect(respuesta.body.errors[0].path).toBeUndefined();
});

test('F07-CA-06 login permite la primera publicación y logout impide la segunda', async () => {
  const respuesta = await graphql(`
    mutation Serial($u: String!, $p: String!, $texto: String!) {
      login(usuario: $u, contrasena: $p) { usuario }
      primera: crearResena(texto: $texto, puntaje: 4) { id }
      logout
      segunda: crearResena(texto: "Reseña después del cierre", puntaje: 2) { id }
    }
  `, { u: cliente, p: clave, texto });
  expect.soft(await reseñasGuardadas()).toEqual([{ autor: cliente, texto, calificacion: 4 }]);
  errorEjecucion(respuesta, 'UNAUTHENTICATED', 'Necesitás iniciar sesión.', 'segunda');
});

test('F07-CA-06 una sesión revocada no permite registrar una reseña', async () => {
  const cookie = await iniciar(cliente);
  revocarSesionesDeUsuario(idCliente);
  const respuesta = await graphql(alta, { texto, puntaje: 4 }, cookie);
  expect(await reseñasGuardadas()).toEqual([]);
  errorEjecucion(respuesta, 'UNAUTHENTICATED', 'Necesitás iniciar sesión.', 'crearResena');
});

test('F07-CA-06 reemplazar ADMIN por CLIENTE en la mutación serial impide el borrado', async () => {
  const cookie = await iniciar(admin);
  const id = await insertarResena();
  const respuesta = await graphql(`
    mutation Cambio($u: String!, $p: String!, $id: ID!) {
      login(usuario: $u, contrasena: $p) { usuario }
      eliminarResena(id: $id)
    }
  `, { u: cliente, p: clave, id: String(id) }, cookie);
  expect(await reseñasGuardadas()).toEqual([{ autor: cliente, texto, calificacion: 4 }]);
  errorEjecucion(respuesta, 'FORBIDDEN', 'No tenés permisos para esta operación.', 'eliminarResena');
});

test('F07-CA-07 REST conserva el listado público y el alta y borrado con token válido', async () => {
  const id = await insertarResena();
  const sid = await iniciar(admin);
  const aplicacionHttp = request(aplicacion.app);
  const csrf = await aplicacionHttp.get('/api/csrf-token').set('Cookie', sid);
  expect(csrf.status).toBe(200);
  const semillas = csrf.headers['set-cookie'];
  const semilla = Array.isArray(semillas) ? semillas.find(cookie => cookie.startsWith('csrf=')) : undefined;
  expect(semilla).toBeDefined();
  const cookies = `${sid}; ${semilla!.split(';', 1)[0]}`;

  const formulario = { autor: admin, texto: '  <em>Reseña REST</em>  ', calificacion: '4' };
  const altaRest = () => aplicacionHttp.post('/api/comentarios')
    .set('Host', host).set('Origin', origen).set('Cookie', cookies).set('X-CSRF-Token', csrf.body.token);
  const largo = await altaRest().send({ ...formulario, texto: 'a'.repeat(281) });
  expect(largo.status).toBe(400);
  expect(largo.body).toEqual({ error: 'La reseña debe tener entre 3 y 280 caracteres.' });

  const creada = await altaRest().send(formulario);
  expect(creada.status).toBe(201);
  expect(creada.body).toEqual({
    id: expect.any(Number), autor: admin, texto: '<em>Reseña REST</em>', calificacion: 4,
    creado_en: expect.any(String),
  });
  const listado = await aplicacionHttp.get('/api/comentarios');
  expect(listado.status).toBe(200);
  expect(listado.body).toEqual({
    comentarios: [creada.body, { id, autor: cliente, texto, calificacion: 4, creado_en: fecha }],
  });

  const bajaRest = () => aplicacionHttp.delete(`/api/comentarios/${creada.body.id}`)
    .set('Host', host).set('Origin', origen).set('Cookie', cookies).set('X-CSRF-Token', csrf.body.token);
  const borrada = await bajaRest();
  expect(borrada.status).toBe(200);
  expect(borrada.body).toEqual(creada.body);
  const inexistente = await bajaRest();
  expect(inexistente.status).toBe(404);
  expect(inexistente.body).toEqual({ error: 'Comentario no encontrado.' });
});

test.each([
  { metodo: 'post', caso: 'ausente', token: null },
  { metodo: 'post', caso: 'inválido', token: 'token de fixture inválido' },
  { metodo: 'delete', caso: 'ausente', token: null },
  { metodo: 'delete', caso: 'inválido', token: 'token de fixture inválido' },
] as const)('F07-CA-07 REST $metodo con token $caso rechaza antes de escribir', async ({ metodo, token }) => {
  const sid = await iniciar(admin);
  const id = await insertarResena();
  const http = request(aplicacion.app);
  const csrf = await http.get('/api/csrf-token').set('Cookie', sid);
  expect(csrf.status).toBe(200);
  const semillas = csrf.headers['set-cookie'];
  const semilla = Array.isArray(semillas) ? semillas.find(cookie => cookie.startsWith('csrf=')) : undefined;
  expect(semilla).toBeDefined();
  const peticion = http[metodo](metodo === 'post' ? '/api/comentarios' : `/api/comentarios/${id}`)
    .set('Host', host).set('Origin', origen).set('Cookie', `${sid}; ${semilla!.split(';', 1)[0]}`);
  if (token) peticion.set('X-CSRF-Token', token);
  if (metodo === 'post') peticion.send({ autor: admin, texto, calificacion: 4 });
  const respuesta = await peticion;
  expect(respuesta.status).toBe(403);
  expect(respuesta.body).toEqual({ error: 'Token anti-CSRF inválido o ausente.', codigo: 'csrf_invalido' });
  expect(await reseñasGuardadas()).toEqual([{ autor: cliente, texto, calificacion: 4 }]);
});

test('F07-CA-07 un POST JSON con sesión y origen propio publica sin token REST', async () => {
  const sid = await iniciar(cliente);
  const respuesta = await graphql(alta, { texto, puntaje: 4 }, sid);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  expect(respuesta.body.data.crearResena).toMatchObject({ autor: cliente, texto, puntaje: 4 });
  expect(await reseñasGuardadas()).toEqual([{ autor: cliente, texto, calificacion: 4 }]);
});

test.each([
  { caso: 'origen ajeno', metodo: 'post', origin: 'http://otro.test', tipo: 'application/json', estado: 403, error: 'Origen no permitido.' },
  { caso: 'origen null', metodo: 'post', origin: 'null', tipo: 'application/json', estado: 403, error: 'Origen no permitido.' },
  { caso: 'tipo de medio no JSON', metodo: 'post', origin: origen, tipo: 'text/plain', estado: 415, error: 'Se requiere application/json.' },
  { caso: 'GET', metodo: 'get', origin: origen, tipo: 'application/json', estado: 405, error: 'Método no permitido.' },
] as const)('F07-CA-07 la frontera GraphQL rechaza $caso antes de Apollo', async ({ metodo, origin, tipo, estado, error }) => {
  const sid = await iniciar(cliente);
  const ejecutar = vi.spyOn(aplicacion.apollo as ApolloServer<ContextoGraphQL>, 'executeHTTPGraphQLRequest');
  const peticion = request(aplicacion.app)[metodo]('/graphql')
    .set('Host', host).set('Origin', origin).set('Content-Type', tipo).set('Cookie', sid);
  if (metodo === 'post') peticion.send(JSON.stringify({ query: alta, variables: { texto, puntaje: 4 } }));
  const respuesta = await peticion;
  expect(respuesta.status).toBe(estado);
  expect(respuesta.body).toEqual({ error });
  if (metodo === 'get') expect(respuesta.headers.allow).toBe('POST');
  expect(ejecutar).not.toHaveBeenCalled();
  expect(await reseñasGuardadas()).toEqual([]);
});

test('F07-CA-07 Apollo conserva la prevención CSRF independientemente del router', async () => {
  const servidor = aplicacion.apollo as ApolloServer<ContextoGraphQL>;
  const contexto = vi.fn(async (): Promise<ContextoGraphQL> => { throw new Error('Apollo no debe crear el contexto.'); });
  const respuesta = await servidor.executeHTTPGraphQLRequest({
    httpGraphQLRequest: {
      method: 'POST', headers: new HeaderMap(), search: '',
      body: { query: 'query Frontera { __typename }' },
    },
    context: contexto,
  });
  expect(respuesta.status).toBe(400);
  expect(respuesta.body.kind).toBe('complete');
  if (respuesta.body.kind !== 'complete') throw new Error('Se esperaba un rechazo HTTP completo.');
  expect(JSON.parse(respuesta.body.string)).toMatchObject({
    errors: [{ message: 'La solicitud GraphQL no es válida.', extensions: { code: 'BAD_REQUEST' } }],
  });
  expect(contexto).not.toHaveBeenCalled();
});

async function enProduccion(probar: (app: typeof aplicacion.app) => Promise<void>) {
  entorno.nodeEnv = 'production';
  let instancia: typeof aplicacion | undefined;
  try {
    instancia = await crearAplicacion();
    await probar(instancia.app);
  } finally {
    try {
      await instancia?.cerrar();
    } finally {
      entorno.nodeEnv = 'test';
    }
  }
}

test('F07-CA-07 producción conserva el mensaje público de una entrada rechazada por el resolver', async () => {
  await enProduccion(async app => {
    const sid = await iniciar(cliente, app);
    const invalido = 'valor de prueba ' + 'a'.repeat(500);
    const respuesta = await graphql(alta, { texto: invalido, puntaje: 3 }, sid, app);
    expect(await reseñasGuardadas()).toEqual([]);
    errorEjecucion(respuesta, 'BAD_USER_INPUT', mensajeEntrada, 'crearResena');
    expect(respuesta.text).not.toContain(invalido);
    expect(respuesta.text).not.toMatch(/stacktrace|originalError/i);
  });
});

test('F07-CA-07 producción omite el valor inválido en coerción de variables', async () => {
  await enProduccion(async app => {
    const sid = await iniciar(cliente, app);
    const invalido = 'puntaje privado de prueba';
    const respuesta = await graphql(alta, { texto, puntaje: invalido }, sid, app);
    expect(await reseñasGuardadas()).toEqual([]);
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.data).toBeUndefined();
    expect(respuesta.body.errors).toHaveLength(1);
    expect(respuesta.body.errors[0]).toMatchObject({ message: 'El dato indicado no es válido.', extensions: { code: 'BAD_USER_INPUT' } });
    expect(respuesta.text).not.toContain(invalido);
    expect(respuesta.text).not.toMatch(/stacktrace|originalError/i);
  });
});

test('F07-CA-07 producción transforma un fallo del servicio en un error interno genérico', async () => {
  await enProduccion(async app => {
    const sid = await iniciar(cliente, app);
    const detalle = 'INSERT INTO comentarios: diagnóstico privado de prueba';
    const crear = vi.spyOn(comentarios, 'crear').mockRejectedValueOnce(new Error(detalle));
    const respuesta = await graphql(alta, { texto, puntaje: 4 }, sid, app);
    errorEjecucion(respuesta, 'INTERNAL_SERVER_ERROR', 'Ocurrió un error interno.', 'crearResena');
    expect(crear).toHaveBeenCalledTimes(1);
    expect(respuesta.text).not.toContain(detalle);
    expect(respuesta.text).not.toMatch(/stacktrace|originalError|INSERT INTO/i);
    expect(await reseñasGuardadas()).toEqual([]);
  });
});
