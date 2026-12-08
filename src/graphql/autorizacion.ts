import { GraphQLError } from 'graphql';
import type { Rol, UsuarioSesion } from '../tipos';
import type { ContextoGraphQL } from './contexto';

/**
 * Lee la identidad vigente y exige alguno de los roles indicados.
 * Se llama al principio del resolver, antes de validar argumentos o leer la base.
 */
export function exigirRol(contexto: Pick<ContextoGraphQL, 'usuario'>, ...roles: Rol[]): UsuarioSesion {
  const usuario = contexto.usuario;
  if (!usuario) {
    throw new GraphQLError('Necesitás iniciar sesión.', { extensions: { code: 'UNAUTHENTICATED' } });
  }
  if (!roles.includes(usuario.rol)) {
    throw new GraphQLError('No tenés permisos para esta operación.', { extensions: { code: 'FORBIDDEN' } });
  }
  return usuario;
}
