import { z } from 'zod';

// RN02: o limite do LinkedIn
export const MAX_POST_LENGTH = 3000;

/** Texto final do post: o link (UC04 A2) vai ao fim, separado por uma linha em branco. */
export function composePostText(text: string, linkUrl?: string | null) {
  return linkUrl ? `${text}\n\n${linkUrl}` : text;
}

// Formulários multipart mandam campo vazio como "": tratamos como ausente.
const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

// RN15: data e hora com fuso, ex.: 2026-12-10T20:00:00-03:00 (o front manda o de Brasília)
const scheduleDateTime = z.iso
  .datetime({ offset: true, error: 'Informe uma data e hora válidas para agendar.' })
  .transform((value) => new Date(value));

const httpUrl = z
  .url({
    protocol: /^https?$/,
    error: 'Informe um link válido, começando com http:// ou https://.',
  })
  .max(2000, 'Link longo demais.');

export const createPostSchema = z
  .object({
    text: z
      .string({ error: 'Escreva o texto do post.' })
      .refine((value) => value.trim().length > 0, 'Escreva o texto do post.')
      .refine(
        (value) => value.length <= MAX_POST_LENGTH,
        `O texto passa de ${MAX_POST_LENGTH.toLocaleString('pt-BR')} caracteres.`,
      ),
    linkUrl: z.preprocess(emptyToUndefined, z.string().trim().pipe(httpUrl).optional()),
    // RN05: padrão Público
    visibility: z.preprocess(
      emptyToUndefined,
      z
        .enum(['PUBLIC', 'CONNECTIONS'], { error: 'Visibilidade deve ser Público ou Só conexões.' })
        .default('PUBLIC'),
    ),
    // RF19: com horário, o post é agendado em vez de publicado na hora
    scheduledAt: z.preprocess(emptyToUndefined, scheduleDateTime.optional()),
  })
  .refine((data) => composePostText(data.text, data.linkUrl).length <= MAX_POST_LENGTH, {
    path: ['text'],
    message: `Com o link, o post passa de ${MAX_POST_LENGTH.toLocaleString('pt-BR')} caracteres.`,
  });

export type CreatePostInput = z.infer<typeof createPostSchema>;

export const postIdParamsSchema = z.object({
  id: z.uuid('Post não encontrado.'),
});

/** RF20: novo horário de um post agendado. */
export const reschedulePostSchema = z.object({
  scheduledAt: z.preprocess(
    emptyToUndefined,
    z.string({ error: 'Informe a nova data e hora.' }).pipe(scheduleDateTime),
  ),
});

export type ReschedulePostInput = z.infer<typeof reschedulePostSchema>;
