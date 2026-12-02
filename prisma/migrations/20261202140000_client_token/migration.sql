-- AlterTable
ALTER TABLE "Conversation" RENAME COLUMN "token" TO "clientToken";

-- AlterTable
ALTER TABLE "Conversation" ALTER COLUMN "clientToken" DROP DEFAULT;

-- DropIndex
DROP INDEX "Conversation_token_key";

-- CreateIndex
CREATE INDEX "Conversation_clientToken_idx" ON "Conversation"("clientToken");
