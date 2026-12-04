import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string({ error: 'Informe o e-mail.' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Informe um e-mail válido.')),
  password: z
    .string({ error: 'Informe a senha.' })
    .min(1, 'Informe a senha.')
    .max(200, 'Senha longa demais.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

// RN12: nova senha com no mínimo 8 caracteres e diferente da atual
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: 'Informe a senha atual.' })
      .min(1, 'Informe a senha atual.')
      .max(200, 'Senha longa demais.'),
    newPassword: z
      .string({ error: 'Informe a nova senha.' })
      .min(8, 'A nova senha deve ter pelo menos 8 caracteres.')
      // o bcrypt ignora o que passa de 72 bytes
      .max(72, 'A nova senha pode ter no máximo 72 caracteres.'),
    confirmPassword: z.string({ error: 'Confirme a nova senha.' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'A confirmação não confere com a nova senha.',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'A nova senha deve ser diferente da atual.',
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
