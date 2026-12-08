import { NOTAS_ORIGEN } from '../../catalogo';
import type { TipoProducto as TipoEnBase, Variedad } from '../../tipos';
import { TipoProducto, type ProductoResolvers } from '../generated/resolvers-types';

export const tiposDeBase: Record<TipoProducto, TipoEnBase> = {
  [TipoProducto.Expreso]: 'espresso',
  [TipoProducto.Filtrado]: 'filtrado',
  [TipoProducto.Pasteleria]: 'pasteleria',
};

const tiposDeApi: Record<TipoEnBase, TipoProducto> = {
  espresso: TipoProducto.Expreso,
  filtrado: TipoProducto.Filtrado,
  pasteleria: TipoProducto.Pasteleria,
};

export const aVariedad = (nombre: string) => ({
  nombre,
  descripcion: NOTAS_ORIGEN[nombre as Variedad] ?? '',
});

export const Producto: ProductoResolvers = {
  id: (p) => String(p.id),
  tipo: (p) => tiposDeApi[p.tipo],
  tamanio: (p) => p.tamano,
  gramosCafe: (p) => p.gramos,
  variedad: (p) => (p.variedad ? aVariedad(p.variedad) : null),
};