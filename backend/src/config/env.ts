import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3333),
    DATABASE_URL: z.url(),
    JWT_SECRET: z.string().min(32, 'deve ter pelo menos 32 caracteres'),
    // RN09: a sessão no site dura 7 dias
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+[smhdwy]?$/, 'use um número seguido de s, m, h, d, w ou y, ex.: 7d')
      .default('7d'),
    FRONTEND_URL: z.url(),
    LINKEDIN_CLIENT_ID: z.string().min(1),
    LINKEDIN_CLIENT_SECRET: z.string().min(1),
    LINKEDIN_REDIRECT_URI: z.url(),
    // RNF18: versão da API do LinkedIn configurável, no formato AAAAMM
    LINKEDIN_API_VERSION: z.string().regex(/^\d{6}$/, 'use o formato AAAAMM, ex.: 202611'),
    // RF19/RNF25: bucket privado do Supabase Storage onde a mídia agendada espera o horário
    SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
    SUPABASE_STORAGE_BUCKET: z
      .string()
      .regex(/^[a-z0-9][a-z0-9._-]*$/, 'use só letras minúsculas, números, ".", "_" e "-"')
      .default('scheduled-media'),
  })
  .superRefine((data, ctx) => {
    // RNF06: em produção, o front, o retorno do OAuth e o Storage só por HTTPS
    if (data.NODE_ENV !== 'production') return;
    for (const key of ['FRONTEND_URL', 'LINKEDIN_REDIRECT_URI', 'SUPABASE_URL'] as const) {
      if (!data[key].startsWith('https://')) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'em produção, use uma URL https://' });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Valida as variáveis de ambiente. Em caso de erro, a mensagem cita só os nomes
 * das variáveis e o motivo, nunca os valores (que podem ser segredos).
 */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas ou ausentes:\n${problems}`);
  }

  return result.data;
}

export const env = parseEnv(process.env);
