import type { ZodType } from 'zod';
import { expect, test } from 'vitest';
import { estadoDesdePersistido } from '../../src/graphql/estado-pedido';

type ModuloValidaciones = { esquemaIdPedido: ZodType<number> };

async function cargarEsquema(): Promise<ZodType<number> | undefined> {
  const rutaValidaciones = '../../src/graphql/validaciones/pedidos';
  const modulo = await import(rutaValidaciones) as Partial<ModuloValidaciones>;
  expect(modulo.esquemaIdPedido, 'F05 debe exportar esquemaIdPedido').toBeDefined();
  return modulo.esquemaIdPedido;
}

test.each([
  ['1', 1],
  ['42', 42],
  ['2147483647', 2_147_483_647],
])('F05-CA-02 valida el formato del ID de pedido (acepta %s)', async (id, esperado) => {
  const esquema = await cargarEsquema();
  if (!esquema) return;
  expect(esquema.safeParse(id)).toEqual({ success: true, data: esperado });
});

test.each(['abc', '0', '-1', '1.5', '007', '', ' 1', '1e3', '2147483648', '99999999999'])(
  'F05-CA-02 valida el formato del ID de pedido (rechaza "%s")',
  async (id) => {
    const esquema = await cargarEsquema();
    if (!esquema) return;
    expect(esquema.safeParse(id).success).toBe(false);
  },
);

test('F05-CA-05 traduce los cinco estados persistidos del TP4', () => {
  // F04 ya incorporó el mapa (F04-CA-13); este caso queda como regresión de F05.
  expect(['abierto', 'preparando', 'listo', 'entregado', 'cancelado'].map(estadoDesdePersistido))
    .toEqual(['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO']);
});
