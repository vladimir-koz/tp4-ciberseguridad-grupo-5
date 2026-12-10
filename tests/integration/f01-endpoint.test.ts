import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import type { Express } from 'express';
import * as aplicacion from '../../src/app';
import * as sesiones from '../../src/middleware/sesion';
import { cookieCruda, crearUsuarioDePrueba, prepararBase } from '../helpers';

const cuerpo = {
  operationName: 'IdentidadActual',
  query: 'query IdentidadActual { yo { usuario } }',
  variables: {},
};
const host = 'origen.test';
let app = aplicacion.default;
let cerrar: (() => Promise<void>) | undefined;

beforeAll(async () => {
  const crearAplicacion = Reflect.get(aplicacion, 'crearAplicacion') as
    (() => Promise<{ app: Express; cerrar: () => Promise<void> }>) | undefined;
  if (crearAplicacion) {
    const instancia = await crearAplicacion();
    app = instancia.app;
    cerrar = instancia.cerrar;
  }
});
afterAll(async () => { await cerrar?.(); });
afterEach(() => vi.restoreAllMocks());

test('F01-CA-01 ejecuta POST JSON y proyecta solo usuario con la sesión GraphQL', async () => {
  await prepararBase();
  const usuario = 'f01_barista';
  const { res } = await crearUsuarioDePrueba(usuario, 'F01-sesion-fixture');
  expect(res.status, 'El login GraphQL de la fixture debe funcionar').toBe(200);
  const cookie = cookieCruda(res).split(';', 1)[0];
  expect(cookie).toMatch(/^sid=.+/);

  const respuesta = await request(app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`).set('Cookie', cookie)
    .set('Content-Type', 'application/json; charset=utf-8').send(cuerpo);
  expect(respuesta.status).toBe(200);
  expect(respuesta.body).toEqual({ data: { yo: { usuario } } });
});

test.each(['get', 'head', 'options', 'put'] as const)(
  'F01-CA-02 rechaza métodos distintos de POST y anuncia Allow (%s)',
  async (metodo) => {
    const obtenerSesion = vi.spyOn(sesiones, 'obtenerSesion');
    const respuesta = await request(app)[metodo]('/graphql').query({ query: cuerpo.query });
    expect.soft(respuesta.status).toBe(405);
    expect.soft(respuesta.headers.allow).toBe('POST');
    if (metodo === 'head') expect.soft(respuesta.text).toBeUndefined();
    expect.soft(obtenerSesion).not.toHaveBeenCalled();
  },
);

test.each([
  ['http://externo.test', 'text/plain'],
  ['http://externo.test', 'application/json'],
  ['null', 'application/json'],
])('F01-CA-03 bloquea un origen ajeno antes de resolver (%s, %s)', async (origen, tipo) => {
  const obtenerSesion = vi.spyOn(sesiones, 'obtenerSesion');
  const respuesta = await request(app).post('/graphql')
    .set('Host', host).set('Origin', origen).set('Content-Type', tipo)
    .send(JSON.stringify(cuerpo));
  expect.soft(respuesta.status).toBe(403);
  expect.soft(respuesta.headers['access-control-allow-origin']).toBeUndefined();
  expect.soft(obtenerSesion).not.toHaveBeenCalled();
});

test.each([
  { caso: 'sin tipo', tipo: undefined, datos: undefined, estado: 415 },
  { caso: 'tipo incorrecto', tipo: 'text/plain', datos: '{}', estado: 415 },
  { caso: 'sin cuerpo', tipo: 'application/json', datos: undefined, estado: 400 },
  { caso: 'JSON mal formado', tipo: 'application/json', datos: '{', estado: 400 },
  { caso: 'sin query', tipo: 'application/json', datos: '{}', estado: 400 },
  { caso: 'query en blanco', tipo: 'application/json', datos: '{"query":" "}', estado: 400 },
])('F01-CA-08 rechaza tipo de medio o cuerpo inválido sin resolver ($caso)', async ({ tipo, datos, estado }) => {
  const obtenerSesion = vi.spyOn(sesiones, 'obtenerSesion');
  const peticion = request(app).post('/graphql');
  if (tipo) peticion.set('Content-Type', tipo);
  if (datos !== undefined) peticion.send(datos);
  const respuesta = await peticion;
  expect.soft(respuesta.status).toBe(estado);
  expect.soft(respuesta.body.error).toBe(
    estado === 415 ? 'Se requiere application/json.' : 'Solicitud JSON inválida.',
  );
  expect.soft(obtenerSesion).not.toHaveBeenCalled();
});
