import 'dotenv/config';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { createPrismaClient } from '../src/data/createPrismaClient';
import { type DeleteDb, deleteUserData, previewUserData } from './deleteUserData';

/**
 * RNF22: apaga todos os dados de um usuário.
 *   yarn data:delete --email eu@exemplo.com            só mostra o que seria apagado
 *   yarn data:delete --email eu@exemplo.com --confirm  apaga de verdade
 */
const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    confirm: { type: 'boolean', default: false },
  },
});

const databaseUrl = z.url().safeParse(process.env.DATABASE_URL);
const email = z.email().safeParse(values.email);

if (!databaseUrl.success || !email.success) {
  const problems = [
    ...(databaseUrl.success ? [] : ['DATABASE_URL ausente ou inválida']),
    ...(email.success ? [] : ['informe o e-mail com --email eu@exemplo.com']),
  ];
  console.error(`Nada foi apagado:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}

const prisma = createPrismaClient(databaseUrl.data);

function describe(summary: { posts: number; linkedinConnections: number }) {
  return `${summary.posts} post(s), ${summary.linkedinConnections} conexão(ões) com o LinkedIn e a conta`;
}

try {
  if (!values.confirm) {
    const preview = await previewUserData(prisma as unknown as DeleteDb, email.data);
    if (!preview.found) {
      console.log('Nenhum usuário com esse e-mail. Nada a apagar.');
    } else {
      console.log(`Seriam apagados: ${describe(preview)}.`);
      console.log('Nada foi apagado. Rode de novo com --confirm para apagar.');
    }
  } else {
    const summary = await deleteUserData(
      (work) => prisma.$transaction((tx) => work(tx as unknown as DeleteDb)),
      email.data,
    );
    console.log(
      summary.found
        ? `Apagados: ${describe(summary)}.`
        : 'Nenhum usuário com esse e-mail. Nada foi apagado.',
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.name : 'Erro ao apagar os dados.');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
