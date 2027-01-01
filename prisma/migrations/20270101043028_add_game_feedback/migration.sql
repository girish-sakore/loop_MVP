-- CreateEnum
CREATE TYPE "FeedbackDifficulty" AS ENUM ('TOO_EASY', 'JUST_RIGHT', 'TOO_HARD');

-- CreateEnum
CREATE TYPE "LearnedLevel" AS ENUM ('YES', 'A_LITTLE', 'NO');

-- CreateEnum
CREATE TYPE "WantMore" AS ENUM ('YES', 'MAYBE', 'NO');

-- CreateTable
CREATE TABLE "game_feedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "difficulty" "FeedbackDifficulty" NOT NULL,
    "learned" "LearnedLevel" NOT NULL,
    "wantMore" "WantMore" NOT NULL,
    "hasWrongAnswer" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[],
    "comment" VARCHAR(500),
    "details" VARCHAR(1000),
    "context" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "game_feedback_gameId_idx" ON "game_feedback"("gameId");

-- CreateIndex
CREATE UNIQUE INDEX "game_feedback_userId_gameId_key" ON "game_feedback"("userId", "gameId");

-- AddForeignKey
ALTER TABLE "game_feedback" ADD CONSTRAINT "game_feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
