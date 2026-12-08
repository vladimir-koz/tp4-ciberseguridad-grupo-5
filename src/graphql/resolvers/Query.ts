import * as catalogo from '../../services/catalogo.service';
import type { Rol as RolSesion } from '../../tipos';
import { Rol, type QueryResolvers } from '../generated/resolvers-types';
import { leerFiltro, leerId } from '../validaciones/catalogo';
import { leerPaginacion } from '../validaciones/paginacion';
import { aVariedad, tiposDeBase } from './Producto';

const roles: Record<RolSesion, Rol> = {
  admin: Rol.Admin,
  barista: Rol.Barista,
  mozo: Rol.Mozo,
  cliente: Rol.Cliente,
};

export const Query: QueryResolvers = {
  async productos(_raiz, argumentos) {
    const { limit, offset } = leerPaginacion(argumentos);
    const { tipo, origen, texto, precioMax } = leerFiltro(argumentos.filtro);
    const todos = await catalogo.listar({
      tipo: tipo ? tiposDeBase[tipo] : undefined,
      variedad: origen ?? undefined,
      q: texto ?? undefined,
    });
    // El precio lo define el dominio: se filtra antes de cortar la página.
    const filtrados = precioMax == null ? todos : todos.filter((p) => p.precio <= precioMax);
    return filtrados.slice(offset, offset + limit);
  },
  async producto(_raiz, { id }) {
    const producto = await catalogo.obtener(leerId(id));
    return producto?.activo ? producto : null;
  },
  async variedades() {
    return (await catalogo.variedades()).map(aVariedad);
  },
  yo(_raiz, _argumentos, { usuario }) {
    if (!usuario) return null;

    return {
      id: String(usuario.id),
      usuario: usuario.username,
      rol: roles[usuario.rol],
      nombre: usuario.nombre,
    };
  },
};