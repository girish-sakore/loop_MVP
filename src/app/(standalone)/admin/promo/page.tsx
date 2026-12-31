import { requireCreatorPage } from "@/lib/admin-page";
import { prisma } from "@/lib/db";
import PromoAdmin from "@/components/admin/promo-admin";

export default async function PromoAdminPage() {
  await requireCreatorPage();

  const codes = await prisma.promoCode.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <PromoAdmin
      initial={codes.map((c) => ({
        id: c.id,
        code: c.code,
        grantDays: c.grantDays,
        maxRedemptions: c.maxRedemptions,
        redeemedCount: c.redeemedCount,
        expiresAt: c.expiresAt?.toISOString() ?? null,
        isActive: c.isActive,
        note: c.note,
        createdAt: c.createdAt.toISOString(),
      }))}
    />
  );
}