-- RN07: no máximo um post em PUBLISHING por usuário, garantido pelo banco.
-- Dois cliques simultâneos em Publicar não geram dois posts no LinkedIn: o segundo
-- INSERT/UPDATE viola este índice e a API responde POST_IN_PROGRESS.
-- O Prisma não modela índice parcial; ele existe só nesta migration.
CREATE UNIQUE INDEX "Post_userId_publishing_key" ON "Post"("userId") WHERE "status" = 'PUBLISHING';
