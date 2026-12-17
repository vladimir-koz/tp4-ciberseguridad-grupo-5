import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';

// El SDL real solo expone `yo { usuario }` (profundidad 2). Hasta que S30
// agregue Mesa.pedidos, la introspección habilitada en test es la única forma
// de armar una consulta válida de 7 niveles contra la fábrica real.
const introspeccionSeisNiveles = 'query IntrospeccionSeis { __schema { types { fields { type { ofType { name } } } } } }';
const introspeccionSieteNiveles = 'query IntrospeccionSiete { __schema { types { fields { type { ofType { ofType { name } } } } } } }';
const host = 'origen.test';

let app: Express;
let cerrar: (() => Promise<void>) | undefined;

beforeAll(async () => {
  const instancia = await crearAplicacion();
  app = instancia.app;
  cerrar = instancia.cerrar;
});
afterAll(async () => { await cerrar?.(); });

function enviar(query: string) {
  return request(app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`)
    .set('Content-Type', 'application/json; charset=utf-8')
    .send({ query });
}

test('S27-CA-06 responde 400 a la introspección de 7 niveles y 200 a la de 6 en POST /graphql', async () => {
  const rechazada = await enviar(introspeccionSieteNiveles);
  expect.soft(rechazada.status).toBe(400);
  expect.soft(rechazada.body.data).toBeUndefined();
  expect.soft(rechazada.body.errors?.[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
  const mensaje: unknown = rechazada.body.errors?.[0]?.message;
  expect.soft(typeof mensaje === 'string' && !introspeccionSieteNiveles.includes(mensaje)).toBe(true);
  expect.soft(JSON.stringify(rechazada.body)).not.toContain('__schema');

  const aceptada = await enviar(introspeccionSeisNiveles);
  expect(aceptada.status).toBe(200);
  expect(aceptada.body.errors).toBeUndefined();
  expect(Array.isArray(aceptada.body.data?.__schema?.types)).toBe(true);
});
