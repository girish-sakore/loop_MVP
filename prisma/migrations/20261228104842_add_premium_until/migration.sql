-- AlterTable
ALTER TABLE "user" ADD COLUMN     "premiumUntil" TIMESTAMP(3);

-- Backfill from the legacy fields.
-- A paid user with no subscriptionEnd was treated as premium forever by the old
-- hasPremium(), so map that to a far-future sentinel to keep their access.
UPDATE "user"
SET "premiumUntil" = COALESCE("subscriptionEnd", TIMESTAMP '9999-12-31 00:00:00')
WHERE "isPremium" = true
  AND ("subscriptionEnd" IS NULL OR "subscriptionEnd" > CURRENT_TIMESTAMP);