import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';

// Hasta que existan listas reales en el SDL (F02, S30), la introspección
// habilitada en test es la forma de armar una consulta costosa válida de
// profundidad 6 contra la fábrica real. Costos según el diseño de S28.
const introspeccionCostosa = 'query IntrospeccionCostosa { __schema { types { fields { args { type { name } } } } } }'; // 16.422
const introspeccionDeS27 = 'query IntrospeccionSeis { __schema { types { fields { type { ofType { name } } } } } }'; // 1.222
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

test('S28-CA-06 responde 400 TOO_MANY_REQUESTS a la introspección costosa y 200 a la de S27 en POST /graphql', async () => {
  const rechazada = await enviar(introspeccionCostosa);
  expect.soft(rechazada.status).toBe(400);
  expect.soft(rechazada.body.data).toBeUndefined();
  expect.soft(rechazada.body.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS');
  expect.soft(rechazada.body.errors?.[0]?.message).toBe('La consulta supera el costo máximo permitido.');
  for (const texto of ['__schema', '16422', '16.422']) {
    expect.soft(JSON.stringify(rechazada.body)).not.toContain(texto);
  }

  const aceptada = await enviar(introspeccionDeS27);
  expect(aceptada.status).toBe(200);
  expect(aceptada.body.errors).toBeUndefined();
  expect(Array.isArray(aceptada.body.data?.__schema?.types)).toBe(true);
});
