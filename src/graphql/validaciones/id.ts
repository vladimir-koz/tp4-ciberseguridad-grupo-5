import { GraphQLError } from 'graphql';
import { z } from 'zod';

const esquemaIdPositivo = z.string().regex(/^[1-9]\d{0,9}$/)
  .transform(Number).pipe(z.number().int().positive().max(2_147_483_647));

export function leerIdPositivo(id: string, mensaje: string): number {
  const resultado = esquemaIdPositivo.safeParse(id);
  if (!resultado.success) {
    throw new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return resultado.data;
}
