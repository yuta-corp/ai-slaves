-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_agentId_fkey";

-- DropIndex
DROP INDEX "Conversation_agentId_idx";

-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "agentId",
ADD COLUMN     "token" TEXT NOT NULL DEFAULT gen_random_uuid();

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_token_key" ON "Conversation"("token");
