import { z } from 'zod';

// En modo Unicode, la clase de sustitutos coincide solo con los que no tienen pareja.
const caracteresNoPersistibles = /[\u0000\uD800-\uDFFF]/u;

export const esquemaResena = z.object({
  texto: z.string().refine((texto) =>
    texto.trim().length > 0 && !caracteresNoPersistibles.test(texto) && [...texto].length <= 500,
  ),
  puntaje: z.number().int().min(1).max(5),
});
