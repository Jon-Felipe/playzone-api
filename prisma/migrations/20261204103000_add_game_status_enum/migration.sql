CREATE TYPE "GameStatus" AS ENUM ('draft', 'published', 'archived');

ALTER TABLE "Game"
ALTER COLUMN "status" TYPE "GameStatus"
USING (
  CASE
    WHEN "status" IN ('draft', 'published', 'archived') THEN "status"
    ELSE 'draft'
  END
)::"GameStatus";
