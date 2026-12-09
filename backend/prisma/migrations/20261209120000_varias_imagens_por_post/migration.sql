-- RN03: um post pode ter até 20 imagens. Guarda quantos arquivos foram anexados,
-- para o histórico mostrar e o reenvio pedir todos de novo (RN08).
ALTER TABLE "Post" ADD COLUMN "mediaCount" INTEGER NOT NULL DEFAULT 0;

-- Até aqui cada post tinha no máximo um arquivo.
UPDATE "Post" SET "mediaCount" = 1 WHERE "mediaType" IS NOT NULL;
