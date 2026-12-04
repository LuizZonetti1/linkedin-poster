import { beforeEach, vi } from 'vitest';
import type { FakePrisma } from './helpers/fakePrisma';

// Nenhum teste toca o banco real: o PrismaClient da API vira um fake em memória.
vi.mock('../src/data/prisma', async () => {
  const { createFakePrisma } = await import('./helpers/fakePrisma');
  return { prisma: createFakePrisma() };
});

beforeEach(async () => {
  const { prisma } = await import('../src/data/prisma');
  (prisma as unknown as FakePrisma).reset();
});
