import { GraphQLError } from 'graphql';
import { z } from 'zod';

// S28 — Contrato común de paginación para toda lista con `limit` y `offset`.
export const LIMIT_POR_DEFECTO = 20;
export const LIMIT_MAXIMO = 50;
export const OFFSET_MAXIMO = 10_000;
export const MENSAJE_PAGINACION = 'Los parámetros de paginación están fuera del rango permitido.';

/** Omitir un argumento o enviarlo como `null` equivale al valor por defecto. */
export const esquemaPaginacion = z.object({
  limit: z.number().int().min(1).max(LIMIT_MAXIMO).nullish()
    .transform((valor) => valor ?? LIMIT_POR_DEFECTO),
  offset: z.number().int().min(0).max(OFFSET_MAXIMO).nullish()
    .transform((valor) => valor ?? 0),
});

export type Paginacion = z.output<typeof esquemaPaginacion>;

export interface ArgumentosPaginacion {
  limit?: unknown;
  offset?: unknown;
}

/**
 * Devuelve los valores efectivos de `limit` y `offset`. Un valor fuera de
 * rango produce `BAD_USER_INPUT` con un mensaje fijo, sin repetir lo recibido.
 */
export function leerPaginacion(argumentos: ArgumentosPaginacion): Paginacion {
  const resultado = esquemaPaginacion.safeParse({ limit: argumentos.limit, offset: argumentos.offset });
  if (!resultado.success) {
    throw new GraphQLError(MENSAJE_PAGINACION, { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return resultado.data;
}
