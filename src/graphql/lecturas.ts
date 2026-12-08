import * as catalogo from '../services/catalogo.service';
import * as mesas from '../services/mesas.service';
import * as pedidos from '../services/pedidos.service';
import type { ProductoConPrecio } from '../tipos';
import { crearLoaders, type LecturasPorLote, type Loaders } from './loaders';

/** F10 — Lecturas por lote de la aplicación: una consulta por relación y petición. */
export const lecturasPorLote: LecturasPorLote = {
  listarItemsDePedidos: (ids) => pedidos.listarItemsDePedidos(ids),
  obtenerProductosPorIds: (ids) => catalogo.obtenerPorIds(ids),
  referenciasDePedidos: (ids) => mesas.referenciasDePedidos(ids),
  listarPorMesas: (mesaIds, filtros) => pedidos.listarPorMesas(mesaIds, filtros),
};

/**
 * Adaptador con las lecturas por elemento previas a F10. Solo lo usa
 * loadersDe para contextos sin loaders (armados a mano); las peticiones reales
 * pasan por crearContexto y usan lecturasPorLote.
 */
export const lecturasPorElemento: LecturasPorLote = {
  async listarItemsDePedidos(ids) {
    return (await Promise.all(ids.map((id) => pedidos.listarItems(id)))).flat();
  },
  async obtenerProductosPorIds(ids) {
    const productos = await Promise.all(ids.map((id) => catalogo.obtener(id)));
    return productos.filter((producto): producto is ProductoConPrecio => producto !== null);
  },
  referenciasDePedidos(ids) {
    return Promise.all(ids.map(async (pedidoId) => ({ pedidoId, referencia: await mesas.referenciaDePedido(pedidoId) })));
  },
  async listarPorMesas(mesaIds, filtros) {
    return (await Promise.all(mesaIds.map((mesaId) => pedidos.listarParaPersonal({ mesaId, ...filtros })))).flat();
  },
};

/** Loaders de una petición real. */
export function crearLoadersDePeticion(): Loaders {
  return crearLoaders(lecturasPorLote);
}

/** Loaders del contexto; si faltan (contexto armado a mano), los crea con lecturas por elemento. */
export function loadersDe(contexto: { loaders?: Loaders }): Loaders {
  contexto.loaders ??= crearLoaders(lecturasPorElemento);
  return contexto.loaders;
}
