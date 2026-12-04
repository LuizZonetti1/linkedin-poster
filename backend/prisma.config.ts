import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Lido direto do ambiente (e não com env()) para `prisma generate` funcionar sem .env.
    // Comandos que precisam do banco (migrate, seed) avisam se ela faltar.
    url: process.env.DATABASE_URL,
  },
});
