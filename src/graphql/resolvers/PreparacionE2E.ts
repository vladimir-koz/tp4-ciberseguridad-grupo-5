import { timingSafeEqual } from 'node:crypto';
import { GraphQLError } from 'graphql';
import config from '../../config';
import { resetear, sembrar, tokenFixturesValido } from '../../services/preparacion-e2e';
import type { ContextoGraphQL } from '../contexto';
import type { MutationResolvers } from '../generated/resolvers-test-types';

function autorizarPreparacion(contexto: ContextoGraphQL): void {
  const esperado = config.tokenFixturesE2E;
  const recibido = contexto.req.get('X-E2E-Fixtures-Token');
  if (!tokenFixturesValido(esperado) || !tokenFixturesValido(recibido)
    || !timingSafeEqual(Buffer.from(esperado), Buffer.from(recibido))) {
    throw new GraphQLError('La preparación de datos de prueba no está autorizada.', {
      extensions: { code: 'FORBIDDEN' },
    });
  }
}

export const PreparacionE2E: Pick<MutationResolvers, 'resetear' | 'sembrar'> = {
  resetear(_raiz, _argumentos, contexto) {
    autorizarPreparacion(contexto);
    return resetear();
  },
  sembrar(_raiz, _argumentos, contexto) {
    autorizarPreparacion(contexto);
    return sembrar();
  },
};
