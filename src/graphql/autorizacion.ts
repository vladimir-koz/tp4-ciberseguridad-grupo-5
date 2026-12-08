import { GraphQLError, type GraphQLResolveInfo } from 'graphql';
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

export const ROLES_PERSONAL = ['admin', 'barista', 'mozo'] as const satisfies readonly Rol[];

/**
 * S30 — Protege un resolver de campo sensible: controla el rol antes de
 * invocarlo, así el resolver interno (y los servicios o loaders que use)
 * nunca se ejecuta para quien no tiene permiso.
 */
export function soloPersonal<TPadre, TArgs, TResultado>(
  resolver: (padre: TPadre, args: TArgs, contexto: ContextoGraphQL, info: GraphQLResolveInfo) => TResultado,
): (padre: TPadre, args: TArgs, contexto: ContextoGraphQL, info: GraphQLResolveInfo) => TResultado {
  return (padre, args, contexto, info) => {
    exigirRol(contexto, ...ROLES_PERSONAL);
    return resolver(padre, args, contexto, info);
  };
}
