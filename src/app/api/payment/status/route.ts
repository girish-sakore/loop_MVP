import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { getBillingState } from "@/lib/billing";

export async function GET() {
  try {
    const session = await getAuthSession();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const state = await getBillingState(userId);
    return NextResponse.json({
      kind: state.kind,
      isPremium: state.isPremium,
      plan: state.plan,
      premiumUntil: state.premiumUntil,
      trialEnd: state.trialEnd,
      cancelAtCycleEnd: state.cancelAtCycleEnd,
    });
  } catch (error) {
    console.error("[payment/status]", error);
    return NextResponse.json({ error: "Could not fetch status." }, { status: 500 });
  }
}