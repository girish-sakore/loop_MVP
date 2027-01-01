import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCreator } from "@/lib/require-creator";
import { handleError } from "@/lib/http-error";
import { createPromoCode } from "@/lib/promo";
import { formatCode } from "@/lib/promo-code";

const TAG = "admin/promo-codes";

const createSchema = z.object({
  grantDays: z.number().int().min(1).max(365),
  maxRedemptions: z.number().int().min(1).nullable(),
  expiresAt: z.string().datetime().nullable(),
  note: z.string().trim().max(200).nullable(),
});

export async function POST(req: Request) {
  try {
    await requireCreator();

    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 },
      );
    }
    const d = parsed.data;

    const promo = await createPromoCode({
      grantDays: d.grantDays,
      maxRedemptions: d.maxRedemptions,
      expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
      note: d.note || null,
    });

    return NextResponse.json({
      promo: { ...promo, displayCode: formatCode(promo.code) },
    });
  } catch (err) {
    return handleError(err, TAG);
  }
}