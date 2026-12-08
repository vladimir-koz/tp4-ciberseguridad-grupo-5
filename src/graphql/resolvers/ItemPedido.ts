import { aCentavos } from '../../catalogo';
import { obtener } from '../../services/catalogo.service';
import { pesosComoInt } from '../../services/importes-pedido';
import type { ItemPedidoResolvers } from '../generated/resolvers-types';

export const ItemPedido: ItemPedidoResolvers = {
  subtotal: (item) => pesosComoInt(BigInt(aCentavos(item.precio_unitario)) * BigInt(item.cantidad)),
  async producto(item) {
    const producto = item.productoVenta ?? await obtener(item.producto_id);
    if (!producto) throw new Error('Falta el producto referenciado por el ítem.');
    return producto;
  },
};
