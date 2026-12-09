import { readFile } from 'node:fs/promises';
import { buildSchema, isObjectType } from 'graphql';
import { expect, test, vi } from 'vitest';
import * as db from '../../src/db';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { Query } from '../../src/graphql/resolvers/Query';
import { ejecutar, FILAS } from '../fixtures/f02-servidor';

vi.mock('../../src/db', () => ({ query: vi.fn() }));

function fila(nombre: string, descripcion: string | null) {
  const producto = FILAS.find((existente) => existente.nombre === nombre);
  if (!producto) throw new Error('Falta la fixture de catálogo: ' + nombre);
  return { ...producto, descripcion };
}

const cafe = fila('Espresso Pocillo Brasil', '  Café de la casa <em>lote 5</em>  ');
const muffin = fila('Muffin de chocolate', 'Muffin recién horneado');
const sinDescripcion = fila('Porción de torta selva negra', null);

test('C02-CA-02 el SDL real declara Producto.descripcion como String anulable', async () => {
  const esquema = buildSchema(await readFile('src/graphql/schema.graphql', 'utf8'));
  const producto = esquema.getType('Producto');
  if (!isObjectType(producto)) throw new Error('Falta el tipo Producto en el SDL');
  expect(producto.getFields().descripcion?.type.toString()).toBe('String');
});

test('C02-CA-02 proyecta las descripciones propias, el nulo histórico y la nota de variedad por separado', async () => {
  vi.mocked(db.query).mockResolvedValue({ rows: [cafe, muffin, sinDescripcion] } as never);

  const respuesta = await ejecutar({ Query, Producto }, `query Descripciones {
    productos(limit: 3) { id descripcion variedad { descripcion } }
  }`);
  expect(respuesta.errors).toBeUndefined();
  expect(respuesta.data).toEqual({
    productos: [
      { id: String(cafe.id), descripcion: cafe.descripcion, variedad: {
        descripcion: 'Acidez baja, cuerpo denso, notas de avellana.',
      } },
      { id: String(muffin.id), descripcion: muffin.descripcion, variedad: null },
      { id: String(sinDescripcion.id), descripcion: null, variedad: null },
    ],
  });
});
