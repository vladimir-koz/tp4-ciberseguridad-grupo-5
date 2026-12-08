import type { MesaResolvers } from '../generated/resolvers-types';

export const Mesa: MesaResolvers = { id: (mesa) => String(mesa.id) };
