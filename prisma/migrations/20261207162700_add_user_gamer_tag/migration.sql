-- AlterTable
ALTER TABLE "User" ADD COLUMN "gamerTag" TEXT;

-- Backfill existing users with unique, registration-compatible gamer tags.
UPDATE "User"
SET "gamerTag" =
  LEFT(
    REGEXP_REPLACE(
      LOWER("firstName" || '-' || "lastName"),
      '[^a-z0-9]+',
      '-',
      'g'
    ),
    21
  )
  || '-'
  || LEFT(REPLACE("id", '-', ''), 8);

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "gamerTag" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_gamerTag_key" ON "User"("gamerTag");
