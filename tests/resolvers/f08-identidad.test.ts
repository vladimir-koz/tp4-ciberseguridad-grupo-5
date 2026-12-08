import { ApolloServer } from '@apollo/server';
import express, { type Request, type Response } from 'express';
import type { GraphQLResolveInfo } from 'graphql';
import request from 'supertest';
import { afterEach, expect, test, vi } from 'vitest';
import { crearContexto, type ContextoGraphQL } from '../../src/graphql/contexto';
import { crearRouterGraphQL } from '../../src/graphql/http';
import { Mutation } from '../../src/graphql/resolvers/Mutation';
import { formatError } from '../../src/graphql/seguridad';
import * as sesion from '../../src/middleware/sesion';
import * as usuarios from '../../src/services/usuarios.service';

await vi.hoisted(async () => {
  const { existsSync } = await import('node:fs');
  const { loadEnvFile } = await import('node:process');
  if (!process.env.TEST_DATABASE_URL && existsSync('.env.test')) loadEnvFile('.env.test');
});

const identidad = { id: 71, username: 'f08_observado', rol: 'cliente' as const, nombre: null };
const otra = { ...identidad, id: 72, username: 'f08_siguiente' };

afterEach(() => {
  vi.restoreAllMocks();
  sesion.sesiones.clear();
});

function respuestaDoble(): Response {
  const cabeceras = new Map<string, string | string[]>();
  return {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
    getHeader: (nombre: string) => cabeceras.get(nombre.toLowerCase()),
    setHeader: (nombre: string, valor: string | string[]) => cabeceras.set(nombre.toLowerCase(), valor),
  } as unknown as Response;
}

test('F08-CA-04 el contexto ya creado observa el alta y el cierre sobre la misma petición', async () => {
  const req = { headers: {} } as Request;
  const res = respuestaDoble();
  const contexto = await crearContexto({ req, res });
  expect(contexto.usuario).toBeNull();
  const sid = sesion.crearSesion(req, res, identidad);
  expect.soft(contexto.usuario).toEqual(identidad);
  sesion.destruirSesion(req);
  expect.soft(sesion.sesiones.has(sid)).toBe(false);
  expect(contexto.usuario).toBeNull();
});

test.each([
  {
    campos: 'alta: login(usuario: "f08_observado", contrasena: "prueba") { usuario } primero: observar segundoLogin: login(usuario: "f08_siguiente", contrasena: "prueba") { usuario } segundo: observar logout final: observar',
    esperado: { alta: { usuario: identidad.username }, primero: identidad.username, segundoLogin: { usuario: otra.username }, segundo: otra.username, logout: true, final: null },
    vivas: 0,
    conPrevia: false,
  },
  {
    campos: 'salir: logout primero: observar alta: login(usuario: "f08_siguiente", contrasena: "prueba") { usuario } final: observar',
    esperado: { salir: true, primero: null, alta: { usuario: otra.username }, final: otra.username },
    vivas: 1,
    conPrevia: true,
  },
])('F08-CA-04 actualiza la identidad entre mutaciones seriales (%#)', async ({ campos, esperado, vivas, conPrevia }) => {
  type Resolver = (raiz: unknown, args: Record<string, unknown>, contexto: ContextoGraphQL, info: GraphQLResolveInfo) => unknown;
  const mutaciones = Mutation as { login?: Resolver; logout?: Resolver };
  expect(mutaciones.login, 'Falta el resolver real de login.').toBeTypeOf('function');
  expect(mutaciones.logout, 'Falta el resolver real de logout.').toBeTypeOf('function');
  const previa = conPrevia ? sesion.crearSesion({ headers: {} } as Request, respuestaDoble(), identidad) : undefined;
  const creadas = vi.spyOn(sesion, 'crearSesion');
  vi.spyOn(usuarios, 'autenticar').mockImplementation(async (nombre) => ({
    ...(nombre === identidad.username ? identidad : otra), password: 'fixture-controlada', creado_en: new Date(0),
  }));

  const servidor = new ApolloServer<ContextoGraphQL>({
    typeDefs: `
      enum Rol { ADMIN BARISTA MOZO CLIENTE }
      type Usuario { id: ID! usuario: String! rol: Rol! nombre: String }
      type Query { disponible: Boolean }
      type Mutation { login(usuario: String!, contrasena: String!): Usuario! logout: Boolean! observar: String }
    `,
    resolvers: {
      Mutation: {
        login: mutaciones.login,
        logout: mutaciones.logout,
        observar: (_raiz, _args, contexto: ContextoGraphQL) => contexto.usuario?.username ?? null,
      },
    },
    formatError,
  });
  await servidor.start();
  try {
    const peticion = request(express().use(crearRouterGraphQL(servidor))).post('/graphql');
    if (previa) peticion.set('Cookie', `sid=${previa}`);
    const respuesta = await peticion.send({ operationName: 'Serial', query: `mutation Serial { ${campos} }` });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ data: esperado });
    const ids = creadas.mock.results.map(({ value }) => value as string);
    expect(ids.filter(id => sesion.sesiones.has(id))).toHaveLength(vivas);
    if (previa) expect(sesion.sesiones.has(previa)).toBe(false);
    const cookies = respuesta.headers['set-cookie'];
    expect(Array.isArray(cookies) && cookies.filter(cookie => cookie.startsWith('sid=')).length).toBe(1);
  } finally {
    await servidor.stop();
  }
});

test('F08-CA-09 la revocación se observa desde contextos anteriores', async () => {
  const res = respuestaDoble();
  const contextos = await Promise.all([identidad, identidad, otra].map(async (usuario) => {
    const sid = sesion.crearSesion({ headers: {} } as Request, res, usuario);
    return crearContexto({ req: { headers: { cookie: `sid=${sid}` } } as Request, res });
  }));
  expect(contextos.map(({ usuario }) => usuario?.id)).toEqual([71, 71, 72]);
  const { revocarSesionesDeUsuario } = sesion as { revocarSesionesDeUsuario?: (id: number) => void };
  expect(revocarSesionesDeUsuario, 'Falta la revocación por identificador de usuario.').toBeTypeOf('function');
  revocarSesionesDeUsuario?.(identidad.id);
  expect(contextos.map(({ usuario }) => usuario?.id ?? null)).toEqual([null, null, 72]);
});
