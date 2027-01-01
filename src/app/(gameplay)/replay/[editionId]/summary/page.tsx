import "../../../../marketing.css";
import { notFound, redirect } from "next/navigation";
import BottomNav from "@/components/layout/bottom-nav";
import Navbar from "@/components/layout/navbar-server";
import { MobileContainer } from "@/components/layout/mobile-container";
import { SummaryHero } from "@/components/summary/summary-hero";
import { BlogReveal } from "@/components/summary/blog-reveal";
import { getAuthSession } from "@/lib/auth-session";
import { hasPremium } from "@/lib/premium";
import { getEditionById } from "@/features/editions/edition-content";
import { orderNodes } from "@/features/editions/node-order";
import { buildSummaryItems } from "@/features/summery/build-summary-items";
import { parseReplayTotals } from "@/features/replay/totals";

type PageProps = {
  params: Promise<{ editionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ReplaySummaryPage({ params, searchParams }: PageProps) {
  const { editionId } = await params;

  const session = await getAuthSession();
  if (!session?.user) redirect("/login");
  if (!hasPremium(session.user.id)) redirect("/pricing");

  const edition = await getEditionById(editionId);
  if (!edition) notFound();

  const totals = parseReplayTotals(await searchParams);
  // No results passed in, so every item has correct = null and no badges show.
  const items = buildSummaryItems(orderNodes(edition.nodes), {});

  return (
    <MobileContainer>
      <Navbar />
      <main>
        <SummaryHero
          label="Replay Summary"
          editionTitle={edition.title}
          category={edition.category ?? ""}
          totalStages={totals.total}
          score={totals.score}
          correctAnswers={totals.correct}
          totalAnswers={totals.total}
        />
        <BlogReveal items={items} />
      </main>
      <BottomNav />
    </MobileContainer>
  );
}