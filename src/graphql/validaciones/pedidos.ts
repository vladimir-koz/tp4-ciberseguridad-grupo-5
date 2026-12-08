import { GraphQLError } from 'graphql';
import { z } from 'zod';

const idMaximo = 2_147_483_647;
const itemPedido = z.strictObject({
  productoId: z.string().regex(/^[1-9]\d{0,9}$/)
    .transform(Number).pipe(z.number().int().positive().max(idMaximo)),
  cantidad: z.number().int().min(1).max(20),
});

export const esquemaNuevoPedido = z.strictObject({
  mesaId: z.number().int().positive().max(idMaximo).nullish(),
  cliente: z.string().trim().min(2).max(40).nullish(),
  items: z.array(itemPedido).min(1).max(20),
});

export type AltaPedidoValidada = z.output<typeof esquemaNuevoPedido>;

/** F05 — ID de pedido: entero positivo de PostgreSQL, en decimal sin signo ni ceros a la izquierda. */
export const esquemaIdPedido = z.string().regex(/^[1-9]\d{0,9}$/)
  .transform(Number).pipe(z.number().int().max(idMaximo));

const esquemaMesaId = z.number().int().positive().max(idMaximo).nullish();

/** F06 — Filtro opcional de mesa de la cola: entero positivo del rango de PostgreSQL. */
export function leerMesaId(mesaId: number | null | undefined): number | undefined {
  const resultado = esquemaMesaId.safeParse(mesaId);
  if (!resultado.success) {
    throw new GraphQLError('El identificador de mesa no es válido.', { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return resultado.data ?? undefined;
}

export function leerIdPedido(id: string): number {
  const resultado = esquemaIdPedido.safeParse(id);
  if (!resultado.success) {
    throw new GraphQLError('El identificador de pedido no es válido.', { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return resultado.data;
}
