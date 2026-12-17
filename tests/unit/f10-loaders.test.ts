import { describe, expect, test, vi } from 'vitest';

type Item = { id: number; pedido_id: number };
type Producto = { id: number; nombre: string };
type Referencia = { tipo: 'mesa'; mesa: { id: number; numero: number } } | { tipo: 'retiro' };
type Cabecera = { id: number; mesa_id: number; estado: string };
type FiltrosMesa = { estado?: string; limit: number; offset: number };
type ClaveMesa = FiltrosMesa & { mesaId: number };

type Lecturas = {
  listarItemsDePedidos: (ids: readonly number[]) => Promise<Item[]>;
  obtenerProductosPorIds: (ids: readonly number[]) => Promise<Producto[]>;
  referenciasDePedidos: (ids: readonly number[]) => Promise<{ pedidoId: number; referencia: Referencia }[]>;
  listarPorMesas: (mesaIds: readonly number[], filtros: FiltrosMesa) => Promise<Cabecera[]>;
};
type Lotes = {
  itemsPorPedido: (claves: readonly number[]) => Promise<unknown[]>;
  productoPorId: (claves: readonly number[]) => Promise<unknown[]>;
  referenciaMesaPorPedido: (claves: readonly number[]) => Promise<unknown[]>;
  pedidosPorMesa: (claves: readonly ClaveMesa[]) => Promise<unknown[]>;
};

async function cargarLotes(lecturas: Lecturas): Promise<Lotes | undefined> {
  const rutaLoaders = '../../src/graphql/loaders';
  const modulo = await import(rutaLoaders).catch(() => ({})) as { lotesDePedidos?: (l: Lecturas) => Lotes };
  expect(modulo.lotesDePedidos, 'F10 debe exportar lotesDePedidos').toBeTypeOf('function');
  return modulo.lotesDePedidos?.(lecturas);
}

// Claves repetidas (3), desordenadas (3 antes que 1) y faltantes (99).
const CLAVES = [3, 1, 3, 99];

const item = (id: number, pedido_id: number) => ({ id, pedido_id });
const producto = (id: number) => ({ id, nombre: `Producto ${id}` });
const mesa4: Referencia = { tipo: 'mesa', mesa: { id: 104, numero: 4 } };

// Pedidos de tres mesas; la lectura simulada filtra y pagina por mesa como la real.
const pedidosDeMesas: Cabecera[] = [
  { id: 1, mesa_id: 104, estado: 'abierto' }, { id: 2, mesa_id: 105, estado: 'abierto' },
  { id: 3, mesa_id: 104, estado: 'preparando' }, { id: 4, mesa_id: 104, estado: 'abierto' },
  { id: 5, mesa_id: 105, estado: 'abierto' }, { id: 6, mesa_id: 104, estado: 'abierto' },
  { id: 7, mesa_id: 104, estado: 'abierto' },
];

function lecturas(): Lecturas {
  return {
    listarItemsDePedidos: vi.fn(async () => [item(10, 1), item(11, 3), item(12, 3)]),
    obtenerProductosPorIds: vi.fn(async () => [producto(1), producto(3)]),
    referenciasDePedidos: vi.fn(async () => [{ pedidoId: 1, referencia: { tipo: 'retiro' } as Referencia }, { pedidoId: 3, referencia: mesa4 }]),
    listarPorMesas: vi.fn(async (mesaIds: readonly number[], { estado, limit, offset }: FiltrosMesa) =>
      mesaIds.flatMap((mesaId) => pedidosDeMesas
        .filter((p) => p.mesa_id === mesaId && (estado === undefined || p.estado === estado))
        .slice(offset, offset + limit))),
  };
}

describe('F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos', () => {
  test('F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (ítems por pedido)', async () => {
    const l = lecturas();
    const lotes = await cargarLotes(l);
    if (!lotes) return;
    expect(await lotes.itemsPorPedido(CLAVES)).toEqual([[item(11, 3), item(12, 3)], [item(10, 1)], [item(11, 3), item(12, 3)], []]);
    expect(l.listarItemsDePedidos).toHaveBeenCalledTimes(1);
  });

  test('F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (productos por ID)', async () => {
    const l = lecturas();
    const lotes = await cargarLotes(l);
    if (!lotes) return;
    expect(await lotes.productoPorId(CLAVES)).toEqual([producto(3), producto(1), producto(3), null]);
    expect(l.obtenerProductosPorIds).toHaveBeenCalledTimes(1);
  });

  test('F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (referencia de mesa)', async () => {
    const l = lecturas();
    const lotes = await cargarLotes(l);
    if (!lotes) return;
    expect(await lotes.referenciaMesaPorPedido(CLAVES)).toEqual([mesa4, { tipo: 'retiro' }, mesa4, null]);
    expect(l.referenciasDePedidos).toHaveBeenCalledTimes(1);
  });

  test('F10-CA-02 las funciones de lote respetan orden, repetidos, faltantes y argumentos (pedidos por mesa)', async () => {
    const l = lecturas();
    const lotes = await cargarLotes(l);
    if (!lotes) return;
    const abiertosDeA3 = { estado: 'abierto', limit: 3, offset: 0 };
    const resultado = await lotes.pedidosPorMesa([
      { mesaId: 104, ...abiertosDeA3 },
      { mesaId: 105, ...abiertosDeA3 },
      { mesaId: 104, limit: 2, offset: 1 },
      { mesaId: 106, ...abiertosDeA3 },
      { mesaId: 104, ...abiertosDeA3 },
    ]);
    const ids = (resultado as Cabecera[][]).map((pedidos) => pedidos.map(({ id }) => id));
    expect(ids).toEqual([[1, 4, 6], [2, 5], [3, 4], [], [1, 4, 6]]);
    // Una lectura por combinación de argumentos, con todas sus mesas.
    expect(l.listarPorMesas).toHaveBeenCalledTimes(2);
    expect(l.listarPorMesas).toHaveBeenCalledWith(expect.arrayContaining([104, 105, 106]), abiertosDeA3);
    expect(l.listarPorMesas).toHaveBeenCalledWith([104], { limit: 2, offset: 1 });
  });
});
