import { z } from 'zod';

// Quem chega ao callback é o navegador vindo do LinkedIn. Um parâmetro estranho
// (repetido, longo demais) vira `undefined` e o service redireciona com erro,
// em vez de mostrar um JSON na tela.
const optionalParam = z.string().max(2000).optional().catch(undefined);

export const linkedinCallbackSchema = z.object({
  code: optionalParam,
  state: optionalParam,
  error: optionalParam,
  error_description: optionalParam,
});

export type LinkedInCallbackQuery = z.infer<typeof linkedinCallbackSchema>;
