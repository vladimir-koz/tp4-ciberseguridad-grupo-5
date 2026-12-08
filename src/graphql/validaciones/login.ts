import { z } from 'zod';

export const esquemaLogin = z.object({
  usuario: z.string().min(1),
  contrasena: z.string().min(1),
});
