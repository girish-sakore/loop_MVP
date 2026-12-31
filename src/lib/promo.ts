import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { PROMO_ERRORS, normalizeCode, generateCode, type PromoErrorCode } from "@/lib/promo-code";

export class PromoError extends Error {
  constructor(public code: PromoErrorCode) {
    super(code);
  }
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 5;
/** A checkout abandoned before payment stops blocking after this long. Confirm against Razorpay's behaviour. */
const ABANDONED_CHECKOUT_MS = 24 * 60 * 60 * 1000;

/**
 * True if the user has a subscription that will charge them again.
 * Used by redeem (inside the user-row lock) and by subscribe.
 */
export async function hasBlockingSubscription(
  userId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<boolean> {
  const row = await db.subscription.findFirst({
    where: {
      userId,
      OR: [
        { status: "created", createdAt: { gte: new Date(Date.now() - ABANDONED_CHECKOUT_MS) } },
        { status: { in: ["authenticated", "pending", "halted"] } },
        { status: "active", cancelAtCycleEnd: false },
      ],
    },
    select: { id: true },
  });
  return row !== null;
}

async function assertNotRateLimited(userId: string) {
  const since = new Date(Date.now() - RATE_WINDOW_MS);
  const attempts = await prisma.promoAttempt.count({
    where: { userId, createdAt: { gte: since } },
  });
  if (attempts >= RATE_MAX_ATTEMPTS) throw new PromoError("RATE_LIMITED");
}

/** Written outside the redemption transaction so failed attempts survive a rollback. */
async function recordAttempt(userId: string, succeeded: boolean) {
  await prisma.promoAttempt
    .create({ data: { userId, succeeded } })
    .catch((err) => console.error("[promo] could not record attempt", err));
}

export type RedeemResult = {
  premiumUntil: string;
  addedDays: number;
  wasPremium: boolean;
};

export async function redeemPromo(userId: string, rawCode: string): Promise<RedeemResult> {
  const code = normalizeCode(rawCode);
  if (!code) throw new PromoError("EMPTY");

  await assertNotRateLimited(userId);

  let result: RedeemResult;
  try {
    result = await prisma.$transaction(async (tx) => {
      // Serializes against other redemptions AND the subscribe route (which takes the same lock).
      const locked = await tx.$queryRaw<{ premiumUntil: Date | null }[]>`
        SELECT "premiumUntil" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
      const user = locked[0];
      if (!user) throw new PromoError("FAILED");

      if (await hasBlockingSubscription(userId, tx)) {
        throw new PromoError("BLOCKED_SUBSCRIPTION");
      }

      const promo = await tx.promoCode.findUnique({ where: { code } });
      if (!promo || !promo.isActive) throw new PromoError("INVALID");
      if (promo.expiresAt && promo.expiresAt <= new Date()) throw new PromoError("EXPIRED");

      const already = await tx.premiumGrant.findUnique({
        where: { userId_promoCodeId: { userId, promoCodeId: promo.id } },
        select: { id: true },
      });
      if (already) throw new PromoError("ALREADY_USED");

      // Conditional increment: only one concurrent request can take the last slot.
      const bumped = await tx.$executeRaw`
        UPDATE "promo_code"
        SET "redeemedCount" = "redeemedCount" + 1
        WHERE "id" = ${promo.id}
          AND ("maxRedemptions" IS NULL OR "redeemedCount" < "maxRedemptions")`;
      if (bumped === 0) throw new PromoError("EXHAUSTED");

      await tx.premiumGrant.create({
        data: {
          userId,
          source: "promo",
          days: promo.grantDays,
          promoCodeId: promo.id,
          note: promo.note,
        },
      });

      // Stack from the later of now and current access. Never overlaps paid time.
      const updated = await tx.$queryRaw<{ premiumUntil: Date }[]>`
        UPDATE "user"
        SET "premiumUntil" = GREATEST(COALESCE("premiumUntil", NOW()), NOW())
                             + make_interval(days => ${promo.grantDays}::int),
            "updatedAt" = NOW()
        WHERE "id" = ${userId}
        RETURNING "premiumUntil"`;

      const wasPremium = !!user.premiumUntil && user.premiumUntil > new Date();

      return {
        premiumUntil: updated[0].premiumUntil.toISOString(),
        addedDays: promo.grantDays,
        wasPremium,
      };
    });
  } catch (err) {
    let mapped: PromoError;
    if (err instanceof PromoError) {
      mapped = err;
    } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      mapped = new PromoError("ALREADY_USED");
    } else {
      console.error("[promo/redeem]", err);
      mapped = new PromoError("FAILED");
    }
    await recordAttempt(userId, false);
    throw mapped;
  }

  await recordAttempt(userId, true);
  return result;
}

export async function createPromoCode(input: {
  grantDays: number;
  maxRedemptions: number | null;
  expiresAt: Date | null;
  note: string | null;
}) {
  return prisma.promoCode.create({
    data: { code: generateCode(), ...input },
  });
}