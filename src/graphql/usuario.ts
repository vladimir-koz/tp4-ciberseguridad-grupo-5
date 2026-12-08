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
