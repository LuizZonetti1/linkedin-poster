import 'dotenv/config';
import { z } from 'zod';
import { createPrismaClient } from '../src/data/createPrismaClient';
import { seedEnvSchema, seedUser } from './seedUser';

const databaseUrl = z.url().safeParse(process.env.DATABASE_URL);
const seedEnv = seedEnvSchema.safeParse(process.env);

if (!databaseUrl.success || !seedEnv.success) {
  const problems = [
    ...(databaseUrl.success ? [] : ['DATABASE_URL ausente ou inválida']),
    ...(seedEnv.success ? [] : seedEnv.error.issues.map((issue) => issue.message)),
  ];
  console.error(`Seed não executado:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}

const prisma = createPrismaClient(databaseUrl.data);

try {
  const result = await seedUser(prisma, {
    email: seedEnv.data.SEED_EMAIL,
    password: seedEnv.data.SEED_PASSWORD,
  });
  console.log(
    result === 'created'
      ? 'Usuário criado.'
      : 'Usuário já existia; nada foi alterado (a senha não é sobrescrita).',
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Erro ao executar o seed.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
