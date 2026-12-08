import request from 'supertest';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { crearAplicacion } from '../../src/app';
import * as db from '../../src/db';

const host = 'origen.test';
let aplicacion: Awaited<ReturnType<typeof crearAplicacion>>;

beforeAll(async () => {
  await db.query(
    `INSERT INTO productos (nombre, tipo, variedad, activo, gramos, precio_base, precio_por_gramo)
     VALUES ($1, 'espresso', 'Colombia', true, 1, 7, 0.01),
            ($2, 'espresso', 'Colombia', true, 100, 0, 0.06),
            ($3, 'espresso', 'Colombia', true, 100, 0, 0.07),
            ($4, 'espresso', 'Etiopía', false, 100, 0, 0.07),
            ($5, 'espresso', 'Brasil', true, 100, 0, 0.08),
            ($6, 'espresso', 'Brasil', true, 100, 0, 0.08)`,
    ['F02 Precio superior', 'F02 Precio inferior', 'F02 Precio exacto', 'F02 Baja', 'F02 Texto A_', 'F02 Texto Ax'],
  );
  aplicacion = await crearAplicacion();
});

afterEach(() => vi.restoreAllMocks());
afterAll(async () => { await aplicacion?.cerrar(); });

async function consultar(operationName: string, query: string, variables: Record<string, unknown> = {}) {
  const respuesta = await request(aplicacion.app).post('/graphql')
    .set('Host', host).set('Origin', `http://${host}`)
    .send({ operationName, query, variables }).expect(200);
  expect(respuesta.body.errors).toBeUndefined();
  return respuesta.body.data;
}

test('F02-CA-05 incluye el precio decimal exacto en el tope antes de paginar', async () => {
  const data = await consultar('CatalogoConTope', `
    query CatalogoConTope($tope: Int!) {
      productos(filtro: { origen: "Colombia", precioMax: $tope }, limit: 1, offset: 1) { nombre }
    }
  `, { tope: 7 });

  // El primer producto de Colombia cuesta $7,01. Los dos siguientes cuestan $6 y $7.
  expect(data.productos).toEqual([{ nombre: 'F02 Precio exacto' }]);
});

test('F02-CA-05 conserva la exclusión de importes superiores al tope por un centavo', async () => {
  const query = `
    query CatalogoFraccion($tope: Int!) {
      productos(filtro: { texto: "F02 Precio superior", precioMax: $tope }) { nombre }
    }
  `;
  const inferior = await consultar('CatalogoFraccion', query, { tope: 7 });
  const superior = await consultar('CatalogoFraccion', query, { tope: 8 });

  expect(inferior.productos).toEqual([]);
  expect(superior.productos).toEqual([{ nombre: 'F02 Precio superior' }]);
});

test('F01-CA-06 conserva en REST las variedades con productos solo inactivos', async () => {
  const respuesta = await request(aplicacion.app).get('/api/productos/variedades').expect(200);

  expect(respuesta.body).toEqual({ variedades: ['Brasil', 'Colombia', 'Etiopía'] });
});

test('F02-CA-01 conserva en GraphQL solamente las variedades con productos activos', async () => {
  const data = await consultar('VariedadesActivas', 'query VariedadesActivas { variedades { nombre } }');

  expect(data.variedades).toEqual([{ nombre: 'Brasil' }, { nombre: 'Colombia' }]);
});

test('F01-CA-06 conserva los comodines de la búsqueda REST del TP4', async () => {
  const respuesta = await request(aplicacion.app).get('/api/productos').query({ q: 'Texto A_' }).expect(200);

  expect(respuesta.body).toMatchObject({
    filtros: { q: 'Texto A_' },
    total: 2,
    productos: [{ nombre: 'F02 Texto A_' }, { nombre: 'F02 Texto Ax' }],
  });
});

test('F02-CA-04 conserva la búsqueda literal de comodines en GraphQL', async () => {
  const data = await consultar('CatalogoLiteral', `
    query CatalogoLiteral($texto: String!) {
      productos(filtro: { texto: $texto }) { nombre }
    }
  `, { texto: 'Texto A_' });

  expect(data.productos).toEqual([{ nombre: 'F02 Texto A_' }]);
});

test('F02-CA-05 conserva la página de S28 y acota la lectura SQL sin precioMax', async () => {
  const consulta = vi.spyOn(db, 'query');
  const data = await consultar('PaginaCatalogo', `
    query PaginaCatalogo($limit: Int!, $offset: Int!) {
      productos(filtro: { texto: "Texto A" }, limit: $limit, offset: $offset) { nombre }
    }
  `, { limit: 1, offset: 1 });

  expect(data.productos).toEqual([{ nombre: 'F02 Texto Ax' }]);
  const lectura = consulta.mock.calls.findIndex(([sql]) => /\bFROM\s+productos\b/i.test(sql));
  expect(lectura, 'La página debe provenir de una lectura del catálogo').toBeGreaterThanOrEqual(0);
  const filas = await consulta.mock.results[lectura].value;
  expect(filas.rowCount, 'PostgreSQL debe devolver solo las filas de la página').toBe(1);
});
