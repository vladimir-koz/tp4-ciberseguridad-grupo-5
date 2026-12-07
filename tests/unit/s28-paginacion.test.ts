import { GraphQLError } from 'graphql';
import { expect, test } from 'vitest';

type Paginacion = { limit: number; offset: number };
type EntradaPaginacion = { limit?: number | null; offset?: number | null };
type ModuloPaginacion = {
  LIMIT_POR_DEFECTO: number;
  LIMIT_MAXIMO: number;
  OFFSET_MAXIMO: number;
  leerPaginacion: (argumentos: EntradaPaginacion) => Paginacion;
};

const MENSAJE = 'Los parámetros de paginación están fuera del rango permitido.';

async function cargarPaginacion(): Promise<ModuloPaginacion['leerPaginacion'] | undefined> {
  const rutaPaginacion = '../../src/graphql/validaciones/paginacion';
  const modulo = await import(rutaPaginacion).catch(() => ({})) as Partial<ModuloPaginacion>;
  expect(
    [modulo.LIMIT_POR_DEFECTO, modulo.LIMIT_MAXIMO, modulo.OFFSET_MAXIMO],
    'S28 debe exportar los límites de paginación acordados',
  ).toEqual([20, 50, 10_000]);
  expect(modulo.leerPaginacion, 'S28 debe exportar leerPaginacion').toBeTypeOf('function');
  return modulo.leerPaginacion;
}

test.each<[string, EntradaPaginacion, Paginacion]>([
  ['argumentos ausentes', {}, { limit: 20, offset: 0 }],
  ['argumentos null', { limit: null, offset: null }, { limit: 20, offset: 0 }],
  ['limit mínimo', { limit: 1 }, { limit: 1, offset: 0 }],
  ['limit máximo', { limit: 50 }, { limit: 50, offset: 0 }],
  ['offset mínimo', { offset: 0 }, { limit: 20, offset: 0 }],
  ['offset máximo', { offset: 10_000 }, { limit: 20, offset: 10_000 }],
])('S28-CA-04 aplica valores por defecto y bordes de limit y offset (acepta %s)', async (_caso, entrada, esperado) => {
  const leerPaginacion = await cargarPaginacion();
  if (!leerPaginacion) return;
  expect(leerPaginacion(entrada)).toEqual(esperado);
});

test.each<[string, EntradaPaginacion, string]>([
  ['limit 0', { limit: 0 }, '0'],
  ['limit 51', { limit: 51 }, '51'],
  ['limit negativo', { limit: -1 }, '-1'],
  ['limit no entero', { limit: 2.5 }, '2.5'],
  ['offset 10.001', { offset: 10_001 }, '10001'],
  ['offset negativo', { offset: -1 }, '-1'],
])('S28-CA-04 aplica valores por defecto y bordes de limit y offset (rechaza %s)', async (_caso, entrada, valor) => {
  const leerPaginacion = await cargarPaginacion();
  if (!leerPaginacion) return;
  let capturado: unknown;
  try {
    leerPaginacion(entrada);
  } catch (error) {
    capturado = error;
  }
  expect(capturado).toBeInstanceOf(GraphQLError);
  if (!(capturado instanceof GraphQLError)) return;
  expect(capturado.extensions.code).toBe('BAD_USER_INPUT');
  expect(capturado.message).toBe(MENSAJE);
  expect(capturado.message).not.toContain(valor);
});
