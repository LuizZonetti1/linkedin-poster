import { z } from 'zod';
import { hashPassword } from '../src/lib/password';

export const seedEnvSchema = z.object({
  SEED_EMAIL: z.email('SEED_EMAIL deve ser um e-mail válido'),
  SEED_PASSWORD: z
    .string({ error: 'SEED_PASSWORD é obrigatória' })
    .min(8, 'SEED_PASSWORD deve ter pelo menos 8 caracteres'),
});

export type SeedInput = { email: string; password: string };

/** Subconjunto do PrismaClient usado pelo seed (facilita o teste com um fake). */
export type SeedDb = {
  user: {
    findFirst(args: {
      select: { id: true; email: true };
    }): Promise<{ id: string; email: string } | null>;
    create(args: {
      data: { email: string; passwordHash: string };
      select: { id: true; email: true };
    }): Promise<{ id: string; email: string }>;
  };
};

export type SeedResult = 'created' | 'already-exists';

/**
 * RN01: o sistema tem um único usuário, criado aqui. Rodar de novo não duplica e
 * não sobrescreve a senha (que pode ter sido trocada pelo UC02).
 */
export async function seedUser(db: SeedDb, input: SeedInput): Promise<SeedResult> {
  const email = input.email.trim().toLowerCase();
  const existing = await db.user.findFirst({ select: { id: true, email: true } });

  if (existing) {
    if (existing.email === email) {
      return 'already-exists';
    }
    throw new Error(
      'Já existe um usuário com outro e-mail. O LinkPost tem um único usuário (RN01); ' +
        'apague os dados antes de criar outro.',
    );
  }

  const passwordHash = await hashPassword(input.password);
  await db.user.create({ data: { email, passwordHash }, select: { id: true, email: true } });
  return 'created';
}
