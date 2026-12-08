import type { ExpressContextFunctionArgument } from '@apollo/server/express4';
import { obtenerSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';

export interface ContextoGraphQL extends ExpressContextFunctionArgument {
  usuario: UsuarioSesion | null;
}

class ContextoDePeticion implements ContextoGraphQL {
  constructor(public req: ContextoGraphQL['req'], public res: ContextoGraphQL['res']) {}

  // Apollo copia las propiedades propias del contexto y conserva su prototipo.
  get usuario(): UsuarioSesion | null {
    return obtenerSesion(this.req)?.usuario ?? null;
  }
}

export async function crearContexto(entrada: ExpressContextFunctionArgument): Promise<ContextoGraphQL> {
  obtenerSesion(entrada.req);
  return new ContextoDePeticion(entrada.req, entrada.res);
}
