import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { getPremiumStatus } from "@/lib/premium";

export async function GET() {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const status = await getPremiumStatus(session.user.id);

    return NextResponse.json({
      isPremium: status.active,
      plan: status.plan,
      premiumUntil: status.until,
    });
  } catch (error) {
    console.error("[payment/status]", error);
    return NextResponse.json({ error: "Could not fetch status." }, { status: 500 });
  }
}