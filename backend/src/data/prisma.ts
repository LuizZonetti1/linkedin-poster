import { env } from '../config/env';
import { createPrismaClient } from './createPrismaClient';

// Instância única usada por toda a API.
export const prisma = createPrismaClient(env.DATABASE_URL);
