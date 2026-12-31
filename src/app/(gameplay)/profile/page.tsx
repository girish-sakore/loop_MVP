import { prisma } from "@/lib/db";
import { getEditionSummaries } from "@/features/editions/edition-content";
import { getAuthSession } from "@/lib/auth-session";
import { getPremiumStatus } from "@/lib/premium";
import { redirect } from "next/navigation";
import { MobileContainer } from "@/components/layout/mobile-container";
import BottomNav from "@/components/layout/bottom-nav";
import ProfileView, {
  type ProfileIdentity,
} from "@/components/profile/profile-view";
import { getStreak } from "@/features/streak/get-streak";
import { hasBlockingSubscription } from "@/lib/promo";

export default async function ProfilePage() {
  const session = await getAuthSession();
  if (!session?.user) redirect("/login");

  const userId = session.user.id;

  const [premium, streak, summaries, doneRows, promoBlocked] = await Promise.all([
    getPremiumStatus(userId),
    getStreak(userId),
    getEditionSummaries(),
    prisma.userNodeProgress.groupBy({
      by: ["editionId"],
      where: { userId, status: "completed" },
      _count: { _all: true },
    }),
    hasBlockingSubscription(userId),
  ]);

  const identity: ProfileIdentity = {
    name: session.user.name ?? "",
    email: session.user.email,
    image: session.user.image ?? null,
    isPremium: premium.active,
    plan: premium.plan,
    subscriptionEnd: premium.until ? premium.until.toISOString() : null,
  };

  const done = new Map(doneRows.map((r) => [r.editionId, r._count._all]));
  const editionsCompleted = summaries.filter((edition) => {
    return edition.gameCount > 0 && done.get(edition.id) === edition.gameCount;
  }).length;

  return (
    <MobileContainer>
      <main className="mb mb-root mb-page profile-page">
        <ProfileView
          identity={identity}
          streak={streak}
          editionsCompleted={editionsCompleted}
          promoBlocked={promoBlocked}
        />
      </main>
      <BottomNav />
    </MobileContainer>
  );
}