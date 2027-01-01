import { redirect } from "next/navigation";

import BottomNav from "@/components/layout/bottom-nav";
import { MobileContainer } from "@/components/layout/mobile-container";
import LibraryView, { type LibraryEdition } from "@/components/matchbox/library-view";
import { getAuthSession } from "@/lib/auth-session";
import { getEditionSummaries, getFeaturedEdition } from "@/features/editions/edition-content";
import { getCompletedCountsByEdition } from "@/lib/edition-progress";
import { hasPremium } from "@/lib/premium";

export default async function LibraryPage() {
  const session = await getAuthSession();
  if (!session?.user) redirect("/login");

  const premium = await hasPremium(session.user.id);
  const [summaries, featured, completed] = await Promise.all([
    getEditionSummaries(),
    getFeaturedEdition(),
    getCompletedCountsByEdition(session.user.id),
  ]);

  const editions: LibraryEdition[] = summaries.map((e, i) => {
    const isFeatured = e.id === featured?.id;
    return {
      id: e.id,
      title: e.title,
      description: e.description,
      category: e.category ?? "Featured",
      publishedAt: e.date,
      weekLabel: e.weekLabel,
      order: summaries.length - i, // oldest = 1; the list is newest-first
      games: e.gameCount,
      completedCount: completed.get(e.id) ?? 0,
      isFeatured,
      locked: !premium && !isFeatured,
    };
  });

  return (
    <MobileContainer>
      <main className="mb mb-root mb-page library-page">
        <LibraryView editions={editions} premiumUser={premium} />
      </main>
      <BottomNav />
    </MobileContainer>
  );
}