import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { prisma } from "@/lib/db";
import { getRazorpayClient } from "@/lib/razorpay-server";
import {
  TRIAL_DAYS,
  getBillingState,
  getPlan,
} from "@/lib/billing";
import { isManagingKind, isPlanKey } from "@/lib/plan-display";

// Lifetime grants (e.g. the migration's far-future sentinel) must not be sold again.
const LIFETIME_CUTOFF = new Date("2100-01-01T00:00:00Z");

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
    let startAt: Date | null = null;
    let trialEnd: Date | null = null;

    if (state.trialEligible) {
      trialEnd = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
      startAt = trialEnd;
    } else if (hasAccess) {
      startAt = state.premiumUntil;
    }

    const sub = await razorpay.subscriptions.create({
      plan_id: plan.planId,
      total_count: plan.totalCount,
      quantity: 1,
      customer_notify: 1,
      ...(startAt && { start_at: Math.floor(startAt.getTime() / 1000) }),
      notes: { userId, plan: plan.key },
    });

    await prisma.subscription.create({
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

    return NextResponse.json({ subscriptionId: sub.id, keyId, plan: plan.key });
  } catch (error) {
    console.error("[payment/subscribe]", error);
    return NextResponse.json({ error: "Could not start checkout." }, { status: 500 });
  }
}