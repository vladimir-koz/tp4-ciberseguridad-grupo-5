import type { Rol as RolSesion } from '../../tipos';
import { Rol, type QueryResolvers } from '../generated/resolvers-types';

const roles: Record<RolSesion, Rol> = {
  admin: Rol.Admin,
  barista: Rol.Barista,
  mozo: Rol.Mozo,
  cliente: Rol.Cliente,
};

export const Query: QueryResolvers = {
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
