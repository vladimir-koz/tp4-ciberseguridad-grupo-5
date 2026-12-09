import { readdir } from 'node:fs/promises';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import config from '../../src/config';
import { query } from '../../src/db';
import { sesiones } from '../../src/middleware/sesion';
import {
  claveF09, clienteF09, cookiesF09, cuentaF09, erroresF09, graphqlF09, hostF09, loginF09,
  origenF09, tokenRestF09, type ClienteF09,
} from '../fixtures/f09-http';

let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;
const admin = 'f09_control_admin';
const cliente = 'f09_control_cliente';

beforeAll(async () => {
  aplicacion = await crearAplicacion();
  await cuentaF09(admin, 'admin');
  await cuentaF09(cliente, 'cliente');
});
afterAll(async () => {
  sesiones.clear();
  await aplicacion?.cerrar();
});

async function agente(cuenta?: string) {
  const visitante = clienteF09(aplicacion.app);
  if (cuenta) expect((await loginF09(visitante, cuenta)).status).toBe(200);
  return visitante;
}

async function insertarResena() {
  const { rows: [resena] } = await query<{ id: number }>(
    'INSERT INTO comentarios (autor, texto, calificacion) VALUES ($1, $2, $3) RETURNING id',
    [cliente, 'Reseña de fixture de moderación', 4],
  );
  return resena.id;
}

async function existeResena(id: number) {
  const { rows } = await query('SELECT id FROM comentarios WHERE id = $1', [id]);
  return rows.length === 1;
}

test.each([
  { identidad: undefined, estado: 401 },
  { identidad: cliente, estado: 403 },
  { identidad: admin, estado: 200 },
])('F09-CA-11 borrado REST con CSRF válido aplica el permiso de sesión y rol ($estado)', async ({ identidad, estado }) => {
  const id = await insertarResena();
  const visitante = await agente(identidad);
  const token = await tokenRestF09(visitante);
  const res = await visitante.delete('/api/comentarios/' + id)
    .set('Host', hostF09).set('Origin', origenF09).set('X-CSRF-Token', token);
  expect.soft(res.status).toBe(estado);
  expect(await existeResena(id)).toBe(estado !== 200);
});

test('F09-CA-11 conserva la exigencia CSRF antes de borrar aun para ADMIN', async () => {
  const id = await insertarResena();
  const visitante = await agente(admin);
  const res = await visitante.delete('/api/comentarios/' + id).set('Host', hostF09).set('Origin', origenF09);
  expect(res.status).toBe(403);
  expect(res.body.codigo).toBe('csrf_invalido');
  expect(await existeResena(id)).toBe(true);
});

const tokenGraphQL = 'mutation PruebaF09 { csrfTokenImagenes }';
const imagen = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+X1sAAAAASUVORK5CYII=';

function subir(visitante: ClienteF09, token: string, origen = origenF09, contenidoBase64 = imagen) {
  return visitante.post('/api/admin/subir-archivo').set('Host', hostF09)
    .set('Origin', origen).set('X-CSRF-Token', token).send({ nombre: 'fixture-f09.png', contenidoBase64 });
}

async function tokenEmitidoEnGraphQL(visitante: ClienteF09) {
  const respuesta = await graphqlF09(visitante, tokenGraphQL);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.errors).toBeUndefined();
  expect(respuesta.body.data.csrfTokenImagenes).toEqual(expect.any(String));
  return { respuesta, token: respuesta.body.data.csrfTokenImagenes as string };
}

test('F09-CA-13 ADMIN obtiene token y semilla sin caché y los usa en la subida REST', async () => {
  const visitante = await agente(admin);
  const { respuesta, token } = await tokenEmitidoEnGraphQL(visitante);
  expect(respuesta.headers['cache-control']).toContain('no-store');
  const semilla = cookiesF09(respuesta).filter(cookie => cookie.startsWith('csrf='));
  expect(semilla).toHaveLength(1);
  expect(semilla[0]).toMatch(/HttpOnly/i);
  expect(semilla[0]).toMatch(/SameSite=Strict/i);
  expect(semilla[0]).toMatch(/Path=\//i);
  const anterior = await readdir(config.uploadsDir);
  const alta = await subir(visitante, token);
  expect(alta.status).toBe(201);
  expect(alta.body).toMatchObject({ tipo: 'image/png', bytes: Buffer.from(imagen, 'base64').length });
  expect(alta.body.url).toMatch(/^\/uploads\/[\w-]+\.png$/);
  const despues = await readdir(config.uploadsDir);
  expect(despues).toHaveLength(anterior.length + 1);
  expect((await subir(visitante, token, origenF09, Buffer.from('texto de fixture').toString('base64'))).status).toBe(400);
  expect(await readdir(config.uploadsDir)).toEqual(despues);
});

test('F09-CA-13 rechaza origen distinto, otra sesión aun con la misma semilla y regeneración de sid', async () => {
  const primera = await agente(admin);
  const segunda = await agente(admin);
  const { respuesta, token } = await tokenEmitidoEnGraphQL(primera);
  const semilla = cookiesF09(respuesta).find(cookie => cookie.startsWith('csrf='));
  expect(semilla).toBeDefined();
  const otroAcceso = await loginF09(segunda, admin);
  const otroSid = cookiesF09(otroAcceso).find(cookie => cookie.startsWith('sid='));
  expect(otroSid).toBeDefined();
  const antes = await readdir(config.uploadsDir);
  const distinta = await subir(segunda, token).set('Cookie', [otroSid, semilla].map(cookie => cookie?.split(';', 1)[0]).join('; '));
  expect(distinta.status).toBe(403);
  expect(distinta.body.codigo).toBe('csrf_invalido');
  const otroOrigen = await subir(primera, token, 'http://externo.test');
  expect(otroOrigen.status).toBe(403);
  expect(otroOrigen.body.codigo).toBe('origen_invalido');
  expect((await loginF09(primera, admin)).status).toBe(200);
  const regenerada = await subir(primera, token);
  expect(regenerada.status).toBe(403);
  expect(regenerada.body.codigo).toBe('csrf_invalido');
  expect(await readdir(config.uploadsDir)).toEqual(antes);
  const vigente = await tokenEmitidoEnGraphQL(primera);
  expect((await subir(primera, vigente.token)).status).toBe(201);
});

test.each([
  [undefined, 'UNAUTHENTICATED'], [cliente, 'FORBIDDEN'],
] as const)('F09-CA-13 una identidad sin permiso no recibe token ni cookie (%s)', async (identidad, codigo) => {
  const respuesta = await graphqlF09(await agente(identidad), tokenGraphQL);
  erroresF09(respuesta, codigo);
  expect(respuesta.body.data).toBeNull();
  expect(cookiesF09(respuesta).some(cookie => cookie.startsWith('csrf='))).toBe(false);
});

test('F09-CA-13 login serial y token producen el par válido de la sesión final', async () => {
  const visitante = await agente(cliente);
  const anterior = await tokenRestF09(visitante);
  const respuesta = await graphqlF09(visitante, `mutation PruebaF09($usuario: String!, $clave: String!) {
    login(usuario: $usuario, contrasena: $clave) { rol }
    csrfTokenImagenes
  }`, { usuario: admin, clave: claveF09 });
  expect(respuesta.body.errors).toBeUndefined();
  expect(respuesta.body.data.login.rol).toBe('ADMIN');
  expect(cookiesF09(respuesta).filter(cookie => cookie.startsWith('sid='))).toHaveLength(1);
  expect((await subir(visitante, anterior)).status).toBe(403);
  expect((await subir(visitante, respuesta.body.data.csrfTokenImagenes)).status).toBe(201);
});
