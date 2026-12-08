import { GraphQLError } from 'graphql';
import { z } from 'zod';
import { TipoProducto } from '../generated/resolvers-types';

const esquemaFiltro = z.object({
  tipo: z.enum(TipoProducto).nullish(),
  origen: z.string().max(100).nullish(),
  texto: z.string().max(100).nullish(),
  precioMax: z.number().int().min(0).nullish(),
});

const esquemaId = z.string().regex(/^[1-9]\d*$/).transform(Number)
  .pipe(z.number().max(2_147_483_647));

function validar<T>(esquema: z.ZodType<T>, valor: unknown, mensaje: string): T {
  const resultado = esquema.safeParse(valor);
  if (!resultado.success) {
    throw new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return resultado.data;
}

export const leerFiltro = (filtro: unknown) =>
  validar(esquemaFiltro, filtro ?? {}, 'El filtro de productos no es válido.');

export const leerId = (id: string) =>
  validar(esquemaId, id, 'El identificador de producto no es válido.');