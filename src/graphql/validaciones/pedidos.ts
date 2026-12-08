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
