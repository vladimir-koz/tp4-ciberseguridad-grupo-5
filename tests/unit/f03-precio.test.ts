import { expect, test } from 'vitest';
import { CATALOGO, calcularPrecio, precioEnCentavos } from '../../src/catalogo';

const preciosTP4 = {
  'Espresso Pocillo Brasil': 502_000,
  'Espresso Mediano Brasil': 628_000,
  'Espresso Taza grande Brasil': 754_000,
  'Espresso Pocillo Colombia': 574_000,
  'Espresso Mediano Colombia': 736_000,
  'Espresso Taza grande Colombia': 898_000,
  'Espresso Pocillo Etiopía': 682_000,
  'Espresso Mediano Etiopía': 898_000,
  'Espresso Taza grande Etiopía': 1_114_000,
  'Filtrado Pocillo Brasil': 404_000,
  'Filtrado Mediano Brasil': 530_000,
  'Filtrado Taza grande Brasil': 670_000,
  'Filtrado Pocillo Colombia': 428_000,
  'Filtrado Mediano Colombia': 590_000,
  'Filtrado Taza grande Colombia': 770_000,
  'Filtrado Pocillo Etiopía': 464_000,
  'Filtrado Mediano Etiopía': 680_000,
  'Filtrado Taza grande Etiopía': 920_000,
  'Muffin de chocolate': 250_000,
  'Porción de torta selva negra': 420_000,
};

test('F03-CA-01 conserva los precios de los 20 productos del TP4 en centavos', () => {
  expect(CATALOGO).toHaveLength(20);
  const precios = Object.fromEntries(CATALOGO.map(producto => [producto.nombre, precioEnCentavos(producto)]));
  expect(precios).toEqual(preciosTP4);

  for (const producto of CATALOGO) {
    expect(precios[producto.nombre], producto.nombre).toBe(calcularPrecio(producto) * 100);
  }
});

test('F03-CA-04 conserva los centavos fraccionarios en el dominio', () => {
  expect(precioEnCentavos({ gramos: 1, precio_base: '7.00', precio_por_gramo: '0.01' })).toBe(701);
});

test('F03-CA-04 admite el máximo entero seguro de centavos', () => {
  const producto = { gramos: 900_719, precio_base: '92556417.10', precio_por_gramo: '99999999.99' };

  expect(precioEnCentavos(producto)).toBe(Number.MAX_SAFE_INTEGER);
});

test.each([
  ['costo por gramos', { gramos: 900_720, precio_base: '0.00', precio_por_gramo: '99999999.99' }],
  ['suma con el precio base', { gramos: 900_719, precio_base: '92556417.11', precio_por_gramo: '99999999.99' }],
])('F03-CA-04 rechaza el desbordamiento entero (%s)', (_caso, producto) => {
  expect(() => precioEnCentavos(producto)).toThrow(RangeError);
});
