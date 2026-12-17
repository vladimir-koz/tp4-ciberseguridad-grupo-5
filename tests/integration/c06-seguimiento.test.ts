import { existsSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';

const host = 'origen.test';
let app: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => { app = await crearAplicacion(); });
afterAll(async () => { await app?.cerrar(); });

test('C06-CA-07 sirve la página con CSP y la API acepta SeguirPedido', async () => {
  const pagina = await request(app.app).get('/').set('Host', host);
  expect(pagina.status).toBe(200);
  expect(pagina.headers['content-security-policy']).toMatch(/script-src 'self'/);
  const html = pagina.text;
  expect(html).toMatch(/<script\s+type="module"\s+src="\/js\/seguimiento\.js"\s*><\/script>/);
  expect(html).toMatch(/<section\b[^>]*\bid="seguimiento"/);
  expect(html).toMatch(/<form\b[^>]*\bid="form-seguimiento"/);
  expect(html).toMatch(/<input\b[^>]*\bid="seguimiento-id"/);
  expect(html).toMatch(/<button\b[^>]*\bid="pedido-seguir"/);
  expect(html, 'Sin scripts con contenido en línea').not.toMatch(/<script\b[^>]*>\s*[^<\s]/);
  expect(html, 'Sin manejadores de eventos en línea').not.toMatch(/\son[a-z]+\s*=/i);

  const modulo = await request(app.app).get('/js/seguimiento.js').set('Host', host);
  expect(modulo.status).toBe(200);
  expect(modulo.headers['content-type']).toMatch(/javascript/);

  const ruta = 'src/public/js/seguimiento.js';
  expect(existsSync(ruta)).toBe(true);
  const fuente = readFileSync(ruta, 'utf8');
  expect(fuente, 'Solo graphql.js hace fetch').not.toMatch(/\bfetch\s*\(/);
  expect(fuente).not.toMatch(/\binnerHTML\b/);
  expect(fuente).toMatch(/from\s+'\.\/graphql\.js'/);
  for (const plantilla of fuente.match(/`[^`]*`/g) ?? []) {
    if (/\b(query|mutation|fragment)\b/.test(plantilla)) expect(plantilla).not.toContain('${');
  }

  // La operación exacta del módulo pasa parseo, validación, profundidad y costo.
  const { OPERACION_SEGUIMIENTO } = await vi.importActual<{
    OPERACION_SEGUIMIENTO: { operationName: string; query: string };
  }>('../../src/public/js/seguimiento.js');
  const respuesta = await request(app.app)
    .post('/graphql')
    .set('Host', host)
    .set('Content-Type', 'application/json')
    .send({ ...OPERACION_SEGUIMIENTO, variables: { id: '2147483647' } });
  expect(respuesta.status).toBe(200);
  expect(respuesta.body.data).toEqual({ pedido: null });
  expect(respuesta.body.errors).toHaveLength(1);
  expect(respuesta.body.errors[0].extensions.code).toBe('NOT_FOUND');
});
