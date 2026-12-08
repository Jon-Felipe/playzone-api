-- AlterTable
ALTER TABLE "User" ADD COLUMN "normalizedGamerTag" TEXT;

-- Backfill the canonical lookup value while preserving display capitalization.
UPDATE "User"
SET "normalizedGamerTag" = LOWER("gamerTag");

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "normalizedGamerTag" SET NOT NULL;

-- Drop the old case-sensitive display constraint.
DROP INDEX "User_gamerTag_key";

-- CreateIndex
CREATE UNIQUE INDEX "User_normalizedGamerTag_key"
ON "User"("normalizedGamerTag");
