import { GraphQLError } from 'graphql';
import { crearPedido, ErrorValidacionPedido } from '../../services/pedidos.service';
import type { MutationResolvers } from '../generated/resolvers-types';
import { esquemaNuevoPedido } from '../validaciones/pedidos';

export const Mutation: MutationResolvers = {
  async crearPedido(_raiz, { input }) {
    const resultado = esquemaNuevoPedido.safeParse(input);
    if (!resultado.success) {
      const campo = resultado.error.issues[0]?.path.at(-1);
      const mensaje = campo === 'cantidad' ? 'La cantidad debe ser un entero entre 1 y 20.'
        : campo === 'items' ? 'El pedido debe contener entre 1 y 20 ítems válidos.'
        : campo === 'mesaId' ? 'La mesa indicada no es válida.'
        : campo === 'productoId' ? 'El identificador del producto no es válido.'
        : 'La entrada del pedido no es válida.';
      throw new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });
    }

    try {
      return await crearPedido(resultado.data);
    } catch (error) {
      if (!(error instanceof ErrorValidacionPedido)) throw error;
      throw new GraphQLError(error.message, { extensions: { code: 'BAD_USER_INPUT' } });
    }
  },
};
