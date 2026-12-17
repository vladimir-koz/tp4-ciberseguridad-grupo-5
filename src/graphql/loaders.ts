import DataLoader from 'dataloader';
import type { FiltrosPorMesa } from '../services/pedidos.service';
import type { PedidoCabecera, PedidoItemPersistido, ProductoConPrecio, ReferenciaMesaPedido } from '../tipos';

/**
 * F10 — Lógica de carga agrupada, sin dependencias de servicios ni de la base:
 * las lecturas se inyectan (src/graphql/lecturas.ts en la aplicación, dobles en
 * las pruebas).
 */
export interface LecturasPorLote {
  listarItemsDePedidos(pedidoIds: readonly number[]): Promise<PedidoItemPersistido[]>;
  obtenerProductosPorIds(ids: readonly number[]): Promise<ProductoConPrecio[]>;
  referenciasDePedidos(pedidoIds: readonly number[]): Promise<{ pedidoId: number; referencia: ReferenciaMesaPedido }[]>;
  listarPorMesas(mesaIds: readonly number[], filtros: FiltrosPorMesa): Promise<PedidoCabecera[]>;
}

export interface ClavePedidosDeMesa extends FiltrosPorMesa {
  mesaId: number;
}

function filtrosDe({ estado, limit, offset }: ClavePedidosDeMesa): FiltrosPorMesa {
  return estado === undefined ? { limit, offset } : { estado, limit, offset };
}

/**
 * Funciones de lote: devuelven un resultado por clave, en el orden pedido,
 * aunque haya claves repetidas o desordenadas. Una clave sin datos se resuelve
 * como lista vacía (relaciones a muchos) o null (relaciones a uno).
 */
export function lotesDePedidos(lecturas: LecturasPorLote) {
  return {
    async itemsPorPedido(claves: readonly number[]): Promise<PedidoItemPersistido[][]> {
      const porPedido = new Map<number, PedidoItemPersistido[]>();
      for (const item of await lecturas.listarItemsDePedidos([...new Set(claves)])) {
        porPedido.set(item.pedido_id, [...(porPedido.get(item.pedido_id) ?? []), item]);
      }
      return claves.map((clave) => porPedido.get(clave) ?? []);
    },
    async productoPorId(claves: readonly number[]): Promise<(ProductoConPrecio | null)[]> {
      const porId = new Map((await lecturas.obtenerProductosPorIds([...new Set(claves)])).map((p) => [p.id, p] as const));
      return claves.map((clave) => porId.get(clave) ?? null);
    },
    async referenciaMesaPorPedido(claves: readonly number[]): Promise<(ReferenciaMesaPedido | null)[]> {
      const porPedido = new Map((await lecturas.referenciasDePedidos([...new Set(claves)])).map((r) => [r.pedidoId, r.referencia] as const));
      return claves.map((clave) => porPedido.get(clave) ?? null);
    },
    async pedidosPorMesa(claves: readonly ClavePedidosDeMesa[]): Promise<PedidoCabecera[][]> {
      // Una lectura por combinación de argumentos, con todas sus mesas.
      const grupos = new Map<string, { filtros: FiltrosPorMesa; mesaIds: Set<number> }>();
      for (const clave of claves) {
        const filtros = filtrosDe(clave);
        const firma = JSON.stringify(filtros);
        const grupo = grupos.get(firma) ?? { filtros, mesaIds: new Set<number>() };
        grupo.mesaIds.add(clave.mesaId);
        grupos.set(firma, grupo);
      }
      const resultados = new Map<string, PedidoCabecera[]>();
      await Promise.all([...grupos].map(async ([firma, { filtros, mesaIds }]) => {
        for (const pedido of await lecturas.listarPorMesas([...mesaIds], filtros)) {
          const clave = `${firma}|${pedido.mesa_id}`;
          resultados.set(clave, [...(resultados.get(clave) ?? []), pedido]);
        }
      }));
      return claves.map((clave) => resultados.get(`${JSON.stringify(filtrosDe(clave))}|${clave.mesaId}`) ?? []);
    },
  };
}

/** Juego de loaders de una petición: el caché vive lo que dura la petición. */
export function crearLoaders(lecturas: LecturasPorLote) {
  const lotes = lotesDePedidos(lecturas);
  return {
    itemsPorPedido: new DataLoader<number, PedidoItemPersistido[]>((claves) => lotes.itemsPorPedido(claves)),
    productoPorId: new DataLoader<number, ProductoConPrecio | null>((claves) => lotes.productoPorId(claves)),
    referenciaMesaPorPedido: new DataLoader<number, ReferenciaMesaPedido | null>((claves) => lotes.referenciaMesaPorPedido(claves)),
    pedidosPorMesa: new DataLoader<ClavePedidosDeMesa, PedidoCabecera[], string>(
      (claves) => lotes.pedidosPorMesa(claves),
      { cacheKeyFn: (clave) => JSON.stringify([clave.mesaId, filtrosDe(clave)]) },
    ),
  };
}

export type Loaders = ReturnType<typeof crearLoaders>;
