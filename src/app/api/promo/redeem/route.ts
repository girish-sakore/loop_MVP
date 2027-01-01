import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth-session";
import { redeemPromo, PromoError } from "@/lib/promo";
import { PROMO_ERRORS } from "@/lib/promo-code";

export async function POST(req: Request) {
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { ok: false, code: "UNAUTHORIZED", message: "Sign in to redeem a code." },
      { status: 401 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  const code = typeof body.code === "string" ? body.code : "";

  try {
    const result = await redeemPromo(userId, code);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof PromoError) {
      const status =
        err.code === "RATE_LIMITED" ? 429 : err.code === "FAILED" ? 500 : 422;
      return NextResponse.json(
        { ok: false, code: err.code, message: PROMO_ERRORS[err.code] },
        { status },
      );
    }
    console.error("[promo/redeem] unexpected", err);
    return NextResponse.json(
      { ok: false, code: "FAILED", message: PROMO_ERRORS.FAILED },
      { status: 500 },
    );
  }
}