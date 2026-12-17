import { GRAPHQL_MAX_INT, GRAPHQL_MIN_INT } from 'graphql';
import { NOTAS_ORIGEN, precioEnCentavos } from '../../catalogo';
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
  precio(producto) {
    const centavos = precioEnCentavos(producto);
    if (centavos % 100 !== 0 || centavos < GRAPHQL_MIN_INT * 100 || centavos > GRAPHQL_MAX_INT * 100) {
      throw new RangeError('El precio no se puede representar como un entero en pesos.');
    }
    return centavos / 100;
  },
};
