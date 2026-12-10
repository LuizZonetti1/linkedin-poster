// Valores falsos e válidos: os testes nunca leem o .env real.
export const testEnv = {
  NODE_ENV: 'test',
  PORT: '3333',
  DATABASE_URL: 'postgresql://linkpost:linkpost@localhost:5432/linkpost_test',
  JWT_SECRET: 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres',
  JWT_EXPIRES_IN: '7d',
  FRONTEND_URL: 'http://localhost:5173',
  LINKEDIN_CLIENT_ID: 'client-id-teste',
  LINKEDIN_CLIENT_SECRET: 'client-secret-teste',
  LINKEDIN_REDIRECT_URI: 'http://localhost:3333/linkedin/callback',
  LINKEDIN_API_VERSION: '202611',
  SUPABASE_URL: 'https://projeto-teste.supabase.co',
  SUPABASE_SECRET_KEY: 'chave-secreta-do-supabase-falsa',
  SUPABASE_STORAGE_BUCKET: 'scheduled-media',
} satisfies Record<string, string>;
