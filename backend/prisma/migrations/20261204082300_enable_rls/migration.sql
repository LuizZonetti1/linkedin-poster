-- O Supabase publica o schema "public" na Data API (PostgREST), acessível com a chave anon.
-- Ligar o RLS sem nenhuma policy bloqueia esse acesso. A API do LinkPost conecta como dona
-- das tabelas e por isso não é afetada. Em outro Postgres, este comando é inofensivo.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LinkedInAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Post" ENABLE ROW LEVEL SECURITY;
