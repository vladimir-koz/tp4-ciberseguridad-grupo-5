import { beforeEach, expect, test, vi } from 'vitest';
import * as db from '../../src/db';
import { Producto } from '../../src/graphql/resolvers/Producto';
import { Query } from '../../src/graphql/resolvers/Query';
import { FILAS, ejecutar } from '../fixtures/f02-servidor';

vi.mock('../../src/db', () => ({ query: vi.fn() }));
const consulta = vi.mocked(db.query);
const responder = (rows: object[]) => consulta.mockResolvedValue({ rows } as never);
const pedir = (query: string) => ejecutar({ Query, Producto }, query);

beforeEach(() => { consulta.mockReset(); responder(FILAS); });

test('F02-CA-01 devuelve el catálogo activo y las variedades', async () => {
  const { data } = await pedir('query Menu { productos(limit: 50) { tipo } }');
  expect(data.productos).toHaveLength(20);
  expect(consulta.mock.calls[0][0]).toContain('activo = true');

  responder([{ variedad: 'Brasil' }, { variedad: 'Colombia' }, { variedad: 'Etiopía' }]);
  const r = await pedir('query Origenes { variedades { nombre descripcion } }');
  expect(r.data.variedades).toHaveLength(3);
  expect(r.data.variedades[1].descripcion).toContain('cítricas');
});

test('F02-CA-02 combina tipo, origen y texto como parámetros', async () => {
  await pedir('query F { productos(filtro: { tipo: EXPRESO, origen: "Colombia", texto: "Mediano" }) { id } }');
  expect(consulta.mock.calls[0][1]).toEqual(['espresso', 'Colombia', '%Mediano%']);
});

test('F02-CA-03 distingue producto, inexistente, baja e ID inválido', async () => {
  const q = (id: string) => `query P { producto(id: "${id}") { id variedad { nombre } } }`;
  responder([FILAS[0]]);
  expect((await pedir(q('1'))).data.producto.id).toBe('1');
  responder([]);
  expect((await pedir(q('999'))).data.producto).toBeNull();
  responder([{ ...FILAS[0], activo: false }]);
  expect((await pedir(q('1'))).data.producto).toBeNull();
  for (const id of ['abc', '0', '01', '2147483648']) {
    expect((await pedir(q(id))).errors[0].extensions.code).toBe('BAD_USER_INPUT');
  }
});

test('F02-CA-04 trata comillas y comodines como texto literal', async () => {
  await pedir(`query F { productos(filtro: { texto: "%_'" }) { id } }`);
  const [sql, valores] = consulta.mock.calls[0];
  expect(valores).toEqual(["%\\%\\_'%"]);
  expect(sql).not.toContain("_'");
});

test('F02-CA-05 filtra por precio antes de paginar', async () => {
  const { data } = await pedir('query F { productos(filtro: { precioMax: 4200 }, limit: 2, offset: 1) { nombre } }');
  // Hasta $4200 hay: Filtrado Pocillo Brasil, Muffin y Torta.
  expect(data.productos.map((p: { nombre: string }) => p.nombre))
    .toEqual(['Muffin de chocolate', 'Porción de torta selva negra']);
});

test('F02-CA-06 rechaza limit 51 sin consultar la base', async () => {
  const { errors } = await pedir('query F { productos(limit: 51) { id } }');
  expect(errors[0].extensions.code).toBe('BAD_USER_INPUT');
  expect(consulta).not.toHaveBeenCalled();
});