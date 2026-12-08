import { aCentavos } from '../../catalogo';
import { pesosComoInt } from '../../services/importes-pedido';
import type { PedidoProyectable } from '../../tipos';
import { soloPersonal } from '../autorizacion';
import { loadersDe } from '../lecturas';
import { estadoDesdePersistido } from '../estado-pedido';
import type { PedidoResolvers } from '../generated/resolvers-types';

export const Pedido: PedidoResolvers = {
  id: (pedido) => String(pedido.id),
  estado: (pedido) => estadoDesdePersistido(pedido.estado),
  total: (pedido) => pesosComoInt(BigInt(aCentavos(pedido.total))),
  creadoEn: (pedido) => pedido.creado_en.toISOString(),
  // S30: resolver explícito; sin él, el resolver por defecto entregaría el contacto a cualquiera.
  cliente: soloPersonal((pedido: PedidoProyectable) => pedido.cliente ?? null),
  items: (pedido, _args, contexto) => pedido.itemsVenta ?? loadersDe(contexto).itemsPorPedido.load(pedido.id),
  async mesa(pedido, _args, contexto) {
    const referencia = pedido.referenciaVenta ?? await loadersDe(contexto).referenciaMesaPorPedido.load(pedido.id);
    if (!referencia) throw new Error('No se encuentra la cabecera del pedido.');
    if (referencia.tipo === 'mesa') return referencia.mesa;
    if (referencia.tipo === 'retiro') return null;
    throw new Error('El pedido no tiene una referencia de mesa o retiro comprobada.');
  },
};
