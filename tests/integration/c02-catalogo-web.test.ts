import request from 'supertest';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { crearAplicacion } from '../../src/app';
import { CATALOGO } from '../../src/catalogo';
import { query } from '../../src/db';

const host = 'origen.test';
let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  for (const nombre of ['Espresso Mediano Colombia', 'Muffin de chocolate']) {
    const producto = CATALOGO.find((fila) => fila.nombre === nombre);
    if (!producto) throw new Error('Falta la fixture de catálogo: ' + nombre);
    await query(`
      INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [producto.nombre, producto.tipo, producto.variedad, producto.tamano, producto.gramos,
      producto.precio_base, producto.precio_por_gramo, producto.descripcion]);
  }
  await query(`INSERT INTO productos (nombre, tipo, variedad, activo) VALUES ($1, $2, $3, false)`,
    ['C02 Café inactivo', 'espresso', 'Etiopía']);
  aplicacion = await crearAplicacion();
});

afterAll(async () => { await aplicacion?.cerrar(); });

async function consultar(operationName: string, documento: string, variables: Record<string, unknown>) {
  const respuesta = await request(aplicacion.app).post('/graphql')
    .set('Host', host).set('Origin', 'http://' + host)
    .send({ operationName, query: documento, variables }).expect(200);
  expect(respuesta.body.errors).toBeUndefined();
  return respuesta.body.data;
}

test('C02-CA-01 y C02-CA-03 el GraphQL real ofrece el precio de referencia y solo orígenes activos', async () => {
  const { productos } = await consultar('Catalogo', `
    query Catalogo($filtro: FiltroProductos, $limit: Int!, $offset: Int!) {
      productos(filtro: $filtro, limit: $limit, offset: $offset) { nombre precio }
    }`, { filtro: { tipo: 'EXPRESO', origen: 'Colombia', texto: 'Mediano' }, limit: 50, offset: 0 });
  expect(productos).toEqual([{ nombre: 'Espresso Mediano Colombia', precio: 7360 }]);

  const { variedades } = await consultar('VariedadesMenu', 'query VariedadesMenu { variedades { nombre } }', {});
  expect(variedades).toEqual([{ nombre: 'Colombia' }]);
});

test('C02-CA-07 mantiene CSP y sirve los scripts estáticos del mismo origen', async () => {
  const pagina = await request(aplicacion.app).get('/').set('Host', host).expect(200);
  expect(pagina.headers['content-type']).toMatch(/^text\/html/);
  const scripts = String(pagina.headers['content-security-policy']).split(';')
    .map((directiva) => directiva.trim()).find((directiva) => directiva.startsWith('script-src '));
  expect(scripts).toContain("'self'");
  expect(scripts).not.toMatch(/'unsafe-inline'|'unsafe-eval'/);
  expect(pagina.text).not.toMatch(/<script\b[^>]*>\s*[^<\s]|\son[a-z]+\s*=/i);

  for (const ruta of ['/js/app.js', '/js/graphql.js']) {
    const modulo = await request(aplicacion.app).get(ruta).set('Host', host).expect(200);
    expect(modulo.headers['content-type']).toMatch(/javascript/);
  }
});

test('C02-CA-07 carga la entrada como módulo externo y reutiliza consultar de C01', async () => {
  const pagina = await request(aplicacion.app).get('/').set('Host', host).expect(200);
  const script = pagina.text.match(/<script\b[^>]*\bsrc=["']\/js\/app\.js["'][^>]*>/i)?.[0];
  expect.soft(script, 'La entrada pública debe ser un módulo del mismo origen').toMatch(/\btype=["']module["']/i);

  const entrada = await request(aplicacion.app).get('/js/app.js').set('Host', host).expect(200);
  expect(entrada.text).toMatch(/import\s*\{[^}]*\bconsultar\b[^}]*\}\s*from\s*['"]\.\/graphql\.js['"]/);
});
