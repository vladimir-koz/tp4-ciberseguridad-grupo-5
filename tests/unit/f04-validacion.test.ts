import { expect, test, vi } from 'vitest';

type Validador = { safeParse: (entrada: unknown) => { success: boolean } };
async function cargarValidador() {
  const modulo = await vi.importActual<{ esquemaNuevoPedido: Validador }>('../../src/graphql/validaciones/pedidos');
  return modulo.esquemaNuevoPedido;
}

const item = { productoId: '1', cantidad: 1 };

test('F04-CA-03 el validador de dominio admite cantidades enteras del 1 al 20', async () => {
  const esquema = await cargarValidador();
  for (const cantidad of [1, 20]) expect(esquema.safeParse({ items: [{ ...item, cantidad }] }).success).toBe(true);
  for (const cantidad of [0, 21, -1, 1.5, '2', null]) {
    expect(esquema.safeParse({ items: [{ ...item, cantidad }] }).success).toBe(false);
  }
});

test('F04-CA-04 el validador de dominio admite listas de 1 a 20 ítems', async () => {
  const esquema = await cargarValidador();
  const items = (cantidad: number) => Array.from({ length: cantidad }, () => ({ ...item }));
  for (const n of [1, 20]) expect(esquema.safeParse({ items: items(n) }).success).toBe(true);
  for (const lista of [[], items(21), [null]]) expect(esquema.safeParse({ items: lista }).success).toBe(false);
});

test('F04-CA-06 el validador estricto rechaza campos extra en cabecera e ítem', async () => {
  const esquema = await cargarValidador();
  for (const campo of ['total', 'precio', 'subtotal', 'estado']) {
    expect(esquema.safeParse({ items: [item], [campo]: 1 }).success).toBe(false);
    expect(esquema.safeParse({ items: [{ ...item, [campo]: 1 }] }).success).toBe(false);
  }
  expect(esquema.safeParse({ mesaId: null, cliente: 'Contacto de prueba', items: [item] }).success).toBe(true);
});
