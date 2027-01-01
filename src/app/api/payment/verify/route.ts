import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { prisma } from "@/lib/db";

function safeCompare(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export async function POST(req: Request) {
  try {
    const session = await getAuthSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return NextResponse.json({ error: "Payments not configured." }, { status: 503 });
    }

    const body = (await req.json().catch(() => null)) as {
      razorpay_payment_id?: string;
      razorpay_subscription_id?: string;
      razorpay_signature?: string;
    } | null;

    const paymentId = body?.razorpay_payment_id;
    const subscriptionId = body?.razorpay_subscription_id;
    const signature = body?.razorpay_signature;

    if (
      typeof paymentId !== "string" || !paymentId ||
      typeof subscriptionId !== "string" || !subscriptionId ||
      typeof signature !== "string" || !signature
    ) {
      return NextResponse.json({ error: "Missing payment fields." }, { status: 400 });
    }

    // Subscription checkout signs payment_id|subscription_id.
    const digest = createHmac("sha256", secret)
      .update(`${paymentId}|${subscriptionId}`)
      .digest("hex");
    if (!safeCompare(digest, signature.trim().toLowerCase())) {
      return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
    }

    // The row must belong to this user. The signature alone doesn't prove ownership.
    const result = await prisma.subscription.updateMany({
      where: { razorpaySubscriptionId: subscriptionId, userId },
      data: { razorpayPaymentId: paymentId },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Subscription not found." }, { status: 403 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[payment/verify]", error);
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}