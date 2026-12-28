import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { prisma } from "@/lib/db";
import { getRazorpayClient } from "@/lib/razorpay-server";
import { LIVE_STATUSES } from "@/lib/billing";

export async function POST() {
  try {
    const session = await getAuthSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return NextResponse.json({ error: "Payments not configured." }, { status: 503 });
    }

    const row = await prisma.subscription.findFirst({
      where: {
        userId,
        razorpaySubscriptionId: { not: null },
        status: { in: LIVE_STATUSES },
      },
      orderBy: { createdAt: "desc" },
    });
    if (!row?.razorpaySubscriptionId) {
      return NextResponse.json({ error: "No active subscription." }, { status: 404 });
    }

    // Stop renewal at the end of the current period. Access continues until
    // premiumUntil regardless of how Razorpay reports the cancellation.
    await razorpay.subscriptions.cancel(row.razorpaySubscriptionId, true);

    await prisma.subscription.update({
      where: { id: row.id },
      data: { cancelAtCycleEnd: true },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[payment/cancel]", error);
    return NextResponse.json({ error: "Could not cancel." }, { status: 500 });
  }
}