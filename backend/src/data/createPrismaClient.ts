import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Cria um PrismaClient a partir de uma URL. Separado de `prisma.ts` para que scripts
 * (seed, exclusão de dados) usem o banco sem exigir as variáveis da API.
 */
export function createPrismaClient(connectionString: string) {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}
