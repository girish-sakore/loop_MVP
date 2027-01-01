import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { extendPremium } from "@/lib/billing";

type RzSubscriptionEntity = {
  id: string;
  status: string;
  current_end?: number | null;
  cancel_at_cycle_end?: boolean;
};

type RzEvent = {
  event: string;
  payload: {
    subscription?: { entity: RzSubscriptionEntity };
    payment?: { entity: { id: string } };
  };
};

// Events that change subscription state. Others are acknowledged and ignored.
const HANDLED = new Set([
  "subscription.authenticated",
  "subscription.activated",
  "subscription.charged",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.completed",
]);

function safeCompare(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });
  }

  // Signature is computed over the raw body, so read it as text before parsing.
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  if (!safeCompare(expected, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  const eventId = req.headers.get("x-razorpay-event-id");
  if (!eventId) {
    return NextResponse.json({ error: "Missing event id." }, { status: 400 });
  }

  let event: RzEvent;
  try {
    event = JSON.parse(raw) as RzEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  // Idempotency: the event id is the primary key. A duplicate delivery
  // fails the insert and is acknowledged without being processed again.
  try {
    await prisma.webhookEvent.create({
      data: { id: eventId, event: event.event },
    });
  } catch (e) {
    if (isUniqueViolation(e)) {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    throw e;
  }

  try {
    if (HANDLED.has(event.event)) {
      await syncSubscription(event);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    // Remove the marker so Razorpay's retry is processed, and return non-2xx to trigger it.
    await prisma.webhookEvent.delete({ where: { id: eventId } }).catch(() => {});
    console.error("[payment/webhook]", event.event, err);
    return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  }
}

async function syncSubscription(event: RzEvent) {
  const entity = event.payload.subscription?.entity;
  if (!entity) return;

  const row = await prisma.subscription.findUnique({
    where: { razorpaySubscriptionId: entity.id },
  });
  if (!row) {
    console.warn("[payment/webhook] unknown subscription", entity.id);
    return;
  }

  const currentEnd = entity.current_end ? new Date(entity.current_end * 1000) : null;
  const paymentId = event.payload.payment?.entity.id;

  await prisma.subscription.update({
    where: { id: row.id },
    data: {
      status: entity.status,
      currentEnd: currentEnd ?? row.currentEnd,
      cancelAtCycleEnd: entity.cancel_at_cycle_end ?? row.cancelAtCycleEnd,
      ...(paymentId && { razorpayPaymentId: paymentId }),
    },
  });

  // Access grants. Access only moves forward, so repeats are harmless.
  let grantUntil: Date | null = null;
  if (event.event === "subscription.authenticated") {
    grantUntil = row.trialEnd; // mandate set up: trial access until trial end
  }
  if (event.event === "subscription.activated" || event.event === "subscription.charged") {
    grantUntil = currentEnd; // a paid period has started or renewed
  }
  if (grantUntil) {
    await extendPremium(row.userId, grantUntil, row.plan);
  }
}