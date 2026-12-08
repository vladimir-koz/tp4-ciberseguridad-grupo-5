import { GraphQLError } from 'graphql';
import type { Rol, UsuarioSesion } from '../tipos';
import type { ContextoGraphQL } from './contexto';

/**
 * Exige una sesión con alguno de los roles indicados y devuelve el usuario.
 * Se llama al principio del resolver, antes de validar argumentos o leer la
 * base, para no revelar datos a quien no tiene permiso. Mensajes del TP4.
 */
export function exigirRol(contexto: Pick<ContextoGraphQL, 'usuario'>, ...roles: Rol[]): UsuarioSesion {
  const { usuario } = contexto;
  if (!usuario) {
    throw new GraphQLError('Necesitás iniciar sesión.', { extensions: { code: 'UNAUTHENTICATED' } });
  }
  if (!roles.includes(usuario.rol)) {
    throw new GraphQLError('No tenés permisos para esta operación.', { extensions: { code: 'FORBIDDEN' } });
  }
  return usuario;
}
