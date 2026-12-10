-- RF19: agendamento de posts (v1.1).
-- Um post agendado começa em SCHEDULED e passa a PUBLISHING no horário (RN13, RN16).
-- Em Postgres 12+, ADD VALUE roda dentro da transação da migration, desde que o
-- valor novo não seja usado nela.
-- AlterEnum
ALTER TYPE "PostStatus" ADD VALUE 'SCHEDULED';

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "scheduledAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PostMedia" (
    "id" TEXT NOT NULL,
    "postId" TEXT,
    "userId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "deleteAfter" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PostMedia_storageKey_key" ON "PostMedia"("storageKey");

-- CreateIndex
CREATE INDEX "PostMedia_deleteAfter_idx" ON "PostMedia"("deleteAfter");

-- CreateIndex
CREATE INDEX "PostMedia_userId_idx" ON "PostMedia"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PostMedia_postId_position_key" ON "PostMedia"("postId", "position");

-- CreateIndex
CREATE INDEX "Post_status_scheduledAt_idx" ON "Post"("status", "scheduledAt");

-- AddForeignKey
ALTER TABLE "PostMedia" ADD CONSTRAINT "PostMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostMedia" ADD CONSTRAINT "PostMedia_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Mesmo motivo da migration enable_rls: o Supabase publica o schema "public" na
-- Data API, e o RLS sem policy bloqueia esse acesso. A API conecta como dona da tabela.
ALTER TABLE "PostMedia" ENABLE ROW LEVEL SECURITY;
