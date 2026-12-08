import type { ResenaResolvers } from '../generated/resolvers-types';

export const Resena: ResenaResolvers = {
  id: (comentario) => String(comentario.id),
  puntaje: (comentario) => comentario.calificacion,
  creadaEn: (comentario) => comentario.creado_en?.toISOString() ?? null,
};
