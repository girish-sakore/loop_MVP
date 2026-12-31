import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { prisma } from "@/lib/db";
import { getRazorpayClient } from "@/lib/razorpay-server";
import { TRIAL_DAYS, getBillingState, getPlan } from "@/lib/billing";
import { isManagingKind, isPlanKey } from "@/lib/plan-display";
import { hasBlockingSubscription } from "@/lib/promo";

// Lifetime grants (e.g. the migration's far-future sentinel) must not be sold again.
const LIFETIME_CUTOFF = new Date("2100-01-01T00:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

/** Thrown inside the transaction when a blocking subscription or promo lock is found. */
class SubscribeConflictError extends Error {
  constructor() {
    super("ALREADY_SUBSCRIBED");
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const razorpay = getRazorpayClient();
    const keyId = process.env.RAZORPAY_KEY_ID;
    if (!razorpay || !keyId) {
      return NextResponse.json({ error: "Payments not configured." }, { status: 503 });
    }

    const body = (await req.json().catch(() => ({}))) as { plan?: unknown };
    if (!isPlanKey(body.plan)) {
      return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
    }
    const plan = getPlan(body.plan);

    // Fast pre-check outside the lock. The authoritative check runs inside the transaction.
    const state = await getBillingState(userId);
    if (isManagingKind(state.kind)) {
      return NextResponse.json({ error: "You already have a subscription." }, { status: 409 });
    }
    if (state.premiumUntil && state.premiumUntil > LIFETIME_CUTOFF) {
      return NextResponse.json({ error: "Your access does not expire." }, { status: 409 });
    }

    // Trial only for users with no access and no previous trial.
    // Users with existing access start paying when that access ends.
    const now = new Date();
    const hasAccess = !!state.premiumUntil && state.premiumUntil > now;
    const trialEnd: Date | null = state.trialEligible
      ? new Date(now.getTime() + TRIAL_DAYS * DAY_MS)
      : null;
    const startAt: Date | null = trialEnd ?? (hasAccess ? state.premiumUntil : null);
    const startAtSec = startAt ? Math.floor(startAt.getTime() / 1000) : null;

    const razorpaySub = await prisma.$transaction(
      async (tx) => {
        // Same lock as promo redemption, so the two cannot interleave.
        await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;

        if (await hasBlockingSubscription(userId, tx)) {
          throw new SubscribeConflictError();
        }

        const sub = await razorpay.subscriptions.create({
          plan_id: plan.planId,
          total_count: plan.totalCount,
          quantity: 1,
          customer_notify: 1,
          ...(startAtSec !== null && { start_at: startAtSec }),
          notes: { userId, plan: plan.key },
        });

        await tx.subscription.create({
          data: {
            userId,
            razorpaySubscriptionId: sub.id,
            razorpayPlanId: plan.planId,
            plan: plan.key,
            status: "created",
            trialEnd,
            amountPaise: plan.amountPaise,
            currency: "INR",
          },
        });

        return sub;
      },
      { timeout: 15000 },
    );

    return NextResponse.json({ subscriptionId: razorpaySub.id, keyId, plan: plan.key });
  } catch (error) {
    if (error instanceof SubscribeConflictError) {
      return NextResponse.json({ error: "You already have a subscription." }, { status: 409 });
    }
    console.error("[payment/subscribe]", error);
    return NextResponse.json({ error: "Could not start checkout." }, { status: 500 });
  }
}