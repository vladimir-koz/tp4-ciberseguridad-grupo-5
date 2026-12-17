import { createHmac, randomBytes } from 'node:crypto';
import config from '../../src/config';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import request, { type Response } from 'supertest';
import { expect } from 'vitest';
import { query } from '../../src/db';
import type { Rol } from '../../src/tipos';

export const claveF09 = 'Clave de prueba F09';
export const hostF09 = 'origen.test';
export const origenF09 = 'http://' + hostF09;

export function clienteF09(app: Express) {
  return request.agent(app);
}

export type ClienteF09 = ReturnType<typeof clienteF09>;

export async function cuentaF09(username: string, rol: Rol, nombre: string | null = null) {
  const password = await bcrypt.hash(claveF09, 4);
  const { rows: [cuenta] } = await query<{ id: number }>(
    'INSERT INTO usuarios (username, password, rol, nombre) VALUES ($1, $2, $3, $4) RETURNING id',
    [username, password, rol, nombre],
  );
  return { ...cuenta, username, rol, nombre, password };
}

export function graphqlF09(cliente: ClienteF09, documento: string, variables: Record<string, unknown> = {}) {
  return cliente.post('/graphql').set('Host', hostF09).set('Origin', origenF09)
    .send({ operationName: 'PruebaF09', query: documento, variables });
}

export function loginF09(cliente: ClienteF09, username: string, password = claveF09) {
  return graphqlF09(cliente, loginGraphQLF09, { usuario: username, contrasena: password });
}

export const loginGraphQLF09 = `mutation PruebaF09($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol nombre }
}`;

export const identidadF09 = 'query PruebaF09 { yo { id usuario rol nombre } }';

export function erroresF09(respuesta: Response, codigo: string, estado = 200) {
  expect(respuesta.status, JSON.stringify(respuesta.body.errors)).toBe(estado);
  expect(respuesta.body.errors).toHaveLength(1);
  expect(respuesta.body.errors[0]).toMatchObject({ extensions: { code: codigo } });
  expect(respuesta.body.errors[0].extensions).toEqual({ code: codigo });
}

export function cookiesF09(respuesta: Response): string[] {
  const cabecera: string | string[] | undefined = respuesta.headers['set-cookie'];
  return typeof cabecera === 'string' ? [cabecera] : cabecera ?? [];
}

/** Par sintético para alcanzar el guard de rol aunque la API no emita token para esa identidad. */
export function csrfFixtureF09(sid = '') {
  const semilla = randomBytes(32).toString('hex');
  const token = createHmac('sha256', config.sessionSecret).update(`${semilla}.${sid}`).digest('hex');
  return { token, cookie: [sid ? 'sid=' + sid : '', 'csrf=' + semilla].filter(Boolean).join('; ') };
}
