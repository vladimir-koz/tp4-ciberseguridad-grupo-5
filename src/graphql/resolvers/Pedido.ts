import { aCentavos } from '../../catalogo';
import { pesosComoInt } from '../../services/importes-pedido';
import { referenciaDePedido } from '../../services/mesas.service';
import { listarItems } from '../../services/pedidos.service';
import type { PedidoProyectable } from '../../tipos';
import { soloPersonal } from '../autorizacion';
import { estadoDesdePersistido } from '../estado-pedido';
import type { PedidoResolvers } from '../generated/resolvers-types';

export const Pedido: PedidoResolvers = {
  id: (pedido) => String(pedido.id),
  estado: (pedido) => estadoDesdePersistido(pedido.estado),
  total: (pedido) => pesosComoInt(BigInt(aCentavos(pedido.total))),
  creadoEn: (pedido) => pedido.creado_en.toISOString(),
  // S30: resolver explícito; sin él, el resolver por defecto entregaría el contacto a cualquiera.
  cliente: soloPersonal((pedido: PedidoProyectable) => pedido.cliente ?? null),
  items: (pedido) => pedido.itemsVenta ?? listarItems(pedido.id),
  async mesa(pedido) {
    const referencia = pedido.referenciaVenta ?? await referenciaDePedido(pedido.id);
    if (referencia.tipo === 'mesa') return referencia.mesa;
    if (referencia.tipo === 'retiro') return null;
    throw new Error('El pedido no tiene una referencia de mesa o retiro comprobada.');
  },
};
