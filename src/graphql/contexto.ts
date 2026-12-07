import type { ExpressContextFunctionArgument } from '@apollo/server/express4';
import { obtenerSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';

export interface ContextoGraphQL extends ExpressContextFunctionArgument {
  usuario: UsuarioSesion | null;
}

export async function crearContexto(entrada: ExpressContextFunctionArgument): Promise<ContextoGraphQL> {
  return {
    ...entrada,
    usuario: obtenerSesion(entrada.req)?.usuario ?? null,
  };
}
