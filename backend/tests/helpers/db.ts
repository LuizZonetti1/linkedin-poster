import { prisma } from '../../src/data/prisma';
import { signSessionToken } from '../../src/lib/jwt';
import { hashPassword } from '../../src/lib/password';
import type { FakePrisma } from './fakePrisma';

/** O prisma da API, que nos testes é o fake em memória (ver tests/setup.ts). */
export const db = prisma as unknown as FakePrisma;

export const DEFAULT_EMAIL = 'luiz@exemplo.com';
export const DEFAULT_PASSWORD = 'senha-atual-123';

// bcrypt custo 12 é lento de propósito; reaproveita o hash entre testes.
const hashCache = new Map<string, string>();

async function cachedHash(password: string) {
  let hash = hashCache.get(password);
  if (!hash) {
    hash = await hashPassword(password);
    hashCache.set(password, hash);
  }
  return hash;
}

export async function createUser(email = DEFAULT_EMAIL, password = DEFAULT_PASSWORD) {
  const passwordHash = await cachedHash(password);
  const user = await db.user.create({ data: { email, passwordHash } });
  return user as { id: string; email: string; passwordHash: string; createdAt: Date };
}

export function authHeader(userId: string) {
  return `Bearer ${signSessionToken(userId)}`;
}
