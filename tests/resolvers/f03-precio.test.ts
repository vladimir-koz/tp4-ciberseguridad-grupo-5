import { beforeEach, expect, test, vi } from 'vitest';
import * as db from '../../src/db';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { Query } from '../../src/graphql/resolvers/Query';
import type { Producto as FilaProducto } from '../../src/tipos';
import { ejecutar, FILAS } from '../fixtures/f02-servidor';

vi.mock('../../src/db', () => ({ query: vi.fn() }));

const consulta = vi.mocked(db.query);
const precioSolo = 'query PrecioSolo { producto(id: "1") { precio } }';
const productoAlTope: FilaProducto = {
  ...FILAS[0],
  nombre: 'F03 Precio de siete pesos',
  gramos: 100,
  precio_base: '0.00',
  precio_por_gramo: '0.07',
};
const productoSobreElTope: FilaProducto = {
  ...productoAlTope,
  id: 2,
  nombre: 'F03 Precio de siete pesos y un centavo',
  precio_base: '0.01',
};

function responder(rows: FilaProducto[]) {
  consulta.mockResolvedValue({ rows, rowCount: rows.length, command: 'SELECT', oid: 0, fields: [] });
}

function pedir(query: string) {
  return ejecutar({ Query, Producto }, query);
}

beforeEach(() => consulta.mockReset());

test('F03-CA-02 devuelve solo el precio de 7360 del espresso mediano Colombia', async () => {
  responder(FILAS.filter(producto => producto.nombre === 'Espresso Mediano Colombia')
    .map(producto => ({ ...producto, id: 1 })));

  const respuesta = await pedir(precioSolo);

  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({ producto: { precio: 7360 } });
});

test.each([
  ['superior', '21474836.47', 2_147_483_647],
  ['inferior', '-21474836.48', -2_147_483_648],
])('F03-CA-04 devuelve el límite %s de GraphQL Int en pesos', async (_caso, coeficiente, precio) => {
  responder([{ ...productoAlTope, precio_por_gramo: coeficiente }]);

  const respuesta = await pedir(precioSolo);

  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({ producto: { precio } });
});

test.each([
  ['un importe con centavos en pesos', productoSobreElTope],
  ['un peso por encima del máximo de Int', { ...productoAlTope, precio_por_gramo: '21474836.48' }],
  ['un peso por debajo del mínimo de Int', { ...productoAlTope, precio_por_gramo: '-21474836.49' }],
  ['un costo que desborda el entero seguro', { ...productoAlTope, gramos: 900_720, precio_por_gramo: '99999999.99' }],
])('F03-CA-04 devuelve un error interno genérico para %s', async (_caso, producto) => {
  responder([{ ...producto, id: 1 }]);

  const respuesta = await pedir(precioSolo);

  expect(respuesta.errors).toEqual([expect.objectContaining({
    message: 'Ocurrió un error interno.',
    path: ['producto', 'precio'],
    extensions: { code: 'INTERNAL_SERVER_ERROR' },
  })]);
  expect(respuesta.data).toEqual({ producto: null });
});

test('F03-CA-05 conserva la selección del producto de 100 gramos a $0,07 con precioMax: 7', async () => {
  responder([productoAlTope, productoSobreElTope]);

  const respuesta = await pedir('query FiltrarAlTope { productos(filtro: { precioMax: 7 }) { nombre } }');

  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({ productos: [{ nombre: productoAlTope.nombre }] });
});

test('F03-CA-05 devuelve precio 7 para el mismo producto admitido por precioMax: 7', async () => {
  responder([productoAlTope, productoSobreElTope]);

  const respuesta = await pedir('query FiltrarYLeerPrecio { productos(filtro: { precioMax: 7 }) { nombre precio } }');

  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({ productos: [{ nombre: productoAlTope.nombre, precio: 7 }] });
});
