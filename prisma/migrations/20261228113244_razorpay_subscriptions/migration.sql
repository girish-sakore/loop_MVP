/*
  Warnings:

  - A unique constraint covering the columns `[razorpaySubscriptionId]` on the table `subscription` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "subscription" ADD COLUMN     "cancelAtCycleEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "currentEnd" TIMESTAMP(3),
ADD COLUMN     "razorpayPlanId" TEXT,
ADD COLUMN     "razorpaySubscriptionId" TEXT,
ADD COLUMN     "trialEnd" TIMESTAMP(3),
ALTER COLUMN "razorpayOrderId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "webhook_event" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_razorpaySubscriptionId_key" ON "subscription"("razorpaySubscriptionId");

-- CreateIndex
CREATE INDEX "subscription_userId_status_idx" ON "subscription"("userId", "status");
