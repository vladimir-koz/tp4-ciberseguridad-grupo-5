import { GraphQLError } from 'graphql';
import * as catalogo from '../../services/catalogo.service';
import * as comentarios from '../../services/comentarios.service';
import { obtener as obtenerPedido } from '../../services/pedidos.service';
import type { QueryResolvers } from '../generated/resolvers-types';
import { aUsuario } from '../usuario';
import { leerFiltro, leerId } from '../validaciones/catalogo';
import { leerPaginacion } from '../validaciones/paginacion';
import { leerIdPedido } from '../validaciones/pedidos';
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
  async pedido(_raiz, { id }) {
    const pedido = await obtenerPedido(leerIdPedido(id));
    if (!pedido) throw new GraphQLError('No se encontró el pedido.', {
      extensions: { code: 'NOT_FOUND' }
    });
    return pedido;
  },
  async variedades() {
    return (await catalogo.variedades({ soloActivos: true })).map(aVariedad);
  },
  resenas(_raiz, argumentos) {
    return comentarios.listar(leerPaginacion(argumentos));
  },
  yo(_raiz, _argumentos, { usuario }) {
    return usuario ? aUsuario(usuario) : null;
  },
};
