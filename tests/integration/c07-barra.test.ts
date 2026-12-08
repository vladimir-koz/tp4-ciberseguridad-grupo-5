import { existsSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';

const host = 'origen.test';
let app: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => { app = await crearAplicacion(); });
afterAll(async () => { await app?.cerrar(); });

test('C07-CA-06 sirve la página con CSP y un módulo sin fetch, innerHTML ni interpolación', async () => {
  const pagina = await request(app.app).get('/barra.html').set('Host', host);
  expect(pagina.status).toBe(200);
  expect(pagina.headers['content-type']).toMatch(/^text\/html/);
  expect(pagina.headers['content-security-policy']).toMatch(/script-src 'self'/);
  const html = pagina.text;
  expect(html).toMatch(/<script\s+type="module"\s+src="\/js\/barra\.js"\s*><\/script>/);
  expect(html, 'Sin scripts con contenido en línea').not.toMatch(/<script\b[^>]*>\s*[^<\s]/);
  expect(html, 'Sin manejadores de eventos en línea').not.toMatch(/\son[a-z]+\s*=/i);
  expect(html).not.toMatch(/<style\b/i);

  const modulo = await request(app.app).get('/js/barra.js').set('Host', host);
  expect(modulo.status).toBe(200);
  expect(modulo.headers['content-type']).toMatch(/javascript/);

  const ruta = 'src/public/js/barra.js';
  expect(existsSync(ruta)).toBe(true);
  const fuente = readFileSync(ruta, 'utf8');
  expect(fuente, 'Solo graphql.js hace fetch').not.toMatch(/\bfetch\s*\(/);
  expect(fuente).not.toMatch(/\binnerHTML\b/);
  expect(fuente).toMatch(/from\s+'\.\/graphql\.js'/);
  // Las operaciones son constantes: ningún documento GraphQL interpola valores.
  for (const plantilla of fuente.match(/`[^`]*`/g) ?? []) {
    if (/\b(query|mutation|fragment)\b/.test(plantilla)) expect(plantilla).not.toContain('${');
  }
});
