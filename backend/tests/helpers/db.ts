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

const DAY_MS = 24 * 60 * 60 * 1000;

/** Conexão com o LinkedIn válida por 30 dias (ou até `expiresAt`). */
export async function connectLinkedIn(
  userId: string,
  expiresAt = new Date(Date.now() + 30 * DAY_MS),
  accessToken = 'token-do-linkedin-falso',
) {
  await db.linkedInAccount.create({
    data: { userId, personSub: 'abc123', accessToken, expiresAt },
  });
}

/** Usuário logado e com o LinkedIn conectado: o cenário padrão de publicação. */
export async function createConnectedUser() {
  const user = await createUser();
  await connectLinkedIn(user.id);
  return { user, auth: authHeader(user.id) };
}

type PostSeed = {
  text?: string;
  status?: 'SCHEDULED' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED';
  scheduledAt?: Date | null;
  mediaType?: 'IMAGE' | 'VIDEO' | null;
  mediaCount?: number;
  linkUrl?: string | null;
  linkedinPostUrn?: string | null;
  error?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export async function createPost(userId: string, seed: PostSeed = {}) {
  const post = await db.post.create({
    data: { userId, text: seed.text ?? 'Post de teste', ...seed },
  });
  return post as { id: string; status: string; createdAt: Date };
}
