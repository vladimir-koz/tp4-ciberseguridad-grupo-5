import type { Producto } from '../tipos';
import type { ProductoAdministrado } from './generated/resolvers-types';

export function aProductoAdministrado(producto: Producto, precio: number | null): ProductoAdministrado {
  return {
    id: String(producto.id),
    nombre: producto.nombre,
    tipo: producto.tipo,
    variedad: producto.variedad,
    tamanio: producto.tamano,
    gramosCafe: producto.gramos,
    descripcion: producto.descripcion,
    activo: producto.activo,
    precioBase: String(producto.precio_base),
    precioPorGramo: String(producto.precio_por_gramo),
    precio,
  };
}
