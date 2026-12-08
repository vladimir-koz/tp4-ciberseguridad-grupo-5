import type { ExpressContextFunctionArgument } from '@apollo/server/express4';
import { obtenerSesion } from '../middleware/sesion';
import type { UsuarioSesion } from '../tipos';
import { crearLoadersDePeticion } from './lecturas';
import type { Loaders } from './loaders';

export interface ContextoGraphQL extends ExpressContextFunctionArgument {
  usuario: UsuarioSesion | null;
  /**
   * F10: loaders de la petición; nunca se comparten entre peticiones. crearContexto
   * siempre los crea; los resolvers los leen con loadersDe, que cubre contextos sin ellos.
   */
  loaders?: Loaders;
}

class ContextoDePeticion implements ContextoGraphQL {
  // Propiedad propia: la copia superficial que hace Apollo por operación comparte las instancias.
  loaders: Loaders = crearLoadersDePeticion();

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
