import type { UsuarioSesion } from '../tipos';
import { Rol, type Usuario } from './generated/resolvers-types';

const roles: Record<UsuarioSesion['rol'], Rol> = {
  admin: Rol.Admin,
  barista: Rol.Barista,
  mozo: Rol.Mozo,
  cliente: Rol.Cliente,
};

export function aUsuario({ id, username, rol, nombre }: UsuarioSesion): Usuario {
  return { id: String(id), usuario: username, rol: roles[rol], nombre };
}

const rolesPersistidos = new Map(Object.entries(roles).map(([persistido, rol]) =>
  [rol, persistido as UsuarioSesion['rol']] as const));

export function rolAPersistido(rol: Rol): UsuarioSesion['rol'] {
  const persistido = rolesPersistidos.get(rol);
  if (!persistido) throw new Error('Rol GraphQL desconocido.');
  return persistido;
}
