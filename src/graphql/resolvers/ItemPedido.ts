import { aCentavos } from '../../catalogo';
import { pesosComoInt } from '../../services/importes-pedido';
import type { ItemPedidoResolvers } from '../generated/resolvers-types';
import { loadersDe } from '../lecturas';

export const ItemPedido: ItemPedidoResolvers = {
  subtotal: (item) => pesosComoInt(BigInt(aCentavos(item.precio_unitario)) * BigInt(item.cantidad)),
  async producto(item, _args, contexto) {
    const producto = item.productoVenta ?? await loadersDe(contexto).productoPorId.load(item.producto_id);
    if (!producto) throw new Error('Falta el producto referenciado por el ítem.');
    return producto;
  },
};
