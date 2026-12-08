import * as catalogo from '../../services/catalogo.service';
import type { QueryResolvers } from '../generated/resolvers-types';
import { aUsuario } from '../usuario';
import { leerFiltro, leerId } from '../validaciones/catalogo';
import { leerPaginacion } from '../validaciones/paginacion';
import { aVariedad, tiposDeBase } from './Producto';

export const Query: QueryResolvers = {
  async productos(_raiz, argumentos) {
    const pagina = leerPaginacion(argumentos);
    const { tipo, origen, texto, precioMax } = leerFiltro(argumentos.filtro);
    return catalogo.listarParaGraphQL({
      tipo: tipo ? tiposDeBase[tipo] : undefined,
      variedad: origen ?? undefined,
      q: texto ?? undefined,
    }, pagina, precioMax);
  },
  async producto(_raiz, { id }) {
    const producto = await catalogo.obtener(leerId(id));
    return producto?.activo ? producto : null;
  },
  async variedades() {
    return (await catalogo.variedades({ soloActivos: true })).map(aVariedad);
  },
  yo(_raiz, _argumentos, { usuario }) {
    return usuario ? aUsuario(usuario) : null;
  },
};
