import { cache } from "react";
import { prisma } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import {
  TRIAL_DAYS,
  type BillingKind,
  type PlanKey,
} from "@/lib/plan-display";

export { TRIAL_DAYS };

/** Statuses that occupy a user's subscription slot. */
export const LIVE_STATUSES: string[] = ["authenticated", "active", "pending"];

export function getPlan(key: PlanKey): {
  key: PlanKey;
  planId: string;
  totalCount: number;
  amountPaise: number;
} {
  const planId =
    key === "monthly"
      ? process.env.RAZORPAY_PLAN_ID_MONTHLY
      : process.env.RAZORPAY_PLAN_ID_YEARLY;
  if (!planId) throw new Error(`Missing Razorpay plan id for ${key}`);

  // total_count is required by Razorpay. These values behave as "until cancelled".
  return key === "monthly"
    ? { key, planId, totalCount: 120, amountPaise: 9900 }
    : { key, planId, totalCount: 10, amountPaise: 69900 };
}

export type BillingState = {
  kind: BillingKind;
  isPremium: boolean;
  plan: PlanKey | null;
  premiumUntil: Date | null;
  trialEnd: Date | null;
  cancelAtCycleEnd: boolean;
  trialEligible: boolean;
};

/** Per-request cache, same pattern as getPremiumStatus. Never cache across requests. */
export const getBillingState = cache(async (userId: string): Promise<BillingState> => {
  const [premium, rows, trialsUsed] = await Promise.all([
    getPremiumStatus(userId),
    prisma.subscription.findMany({
      where: { userId, razorpaySubscriptionId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.subscription.count({
      where: { userId, trialEnd: { not: null }, status: { not: "created" } },
    }),
  ]);

  const live = rows.find((r) => LIVE_STATUSES.includes(r.status));
  const latest = rows.find((r) => r.status !== "created");
  const now = new Date();

  let kind: BillingKind;
  if (live) {
    if (live.cancelAtCycleEnd) kind = "cancelling";
    else if (live.status === "authenticated" && live.trialEnd && live.trialEnd > now) kind = "trialing";
    else kind = "active";
  } else if (latest?.status === "halted") {
    kind = "halted";
  } else if (premium.active) {
    kind = "legacy"; // access from a one-off order, promo, or admin grant
  } else {
    kind = "none";
  }

  return {
    kind,
    isPremium: premium.active,
    plan: ((live ?? latest)?.plan ?? premium.plan ?? null) as PlanKey | null,
    premiumUntil: premium.until,
    trialEnd: live?.trialEnd ?? null,
    cancelAtCycleEnd: live?.cancelAtCycleEnd ?? false,
    trialEligible: trialsUsed === 0 && !premium.active,
  };
});

/**
 * Extends access to `until`, never shortening it. GREATEST ignores NULL, so a
 * user with no premiumUntil simply gets `until`. Safe under retries and reordering.
 */
export async function extendPremium(userId: string, until: Date, plan: string | null) {
  await prisma.$executeRaw`
    UPDATE "user"
    SET "premiumUntil" = GREATEST("premiumUntil", ${until}),
        "plan" = COALESCE(${plan}::text, "plan"),
        "updatedAt" = NOW()
    WHERE "id" = ${userId}
  `;
}