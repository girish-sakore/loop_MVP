import { redirect } from "next/navigation";
import { MobileContainer } from "@/components/layout/mobile-container";
import BottomNav from "@/components/layout/bottom-nav";
import Navbar from "@/components/layout/navbar-server";
import { SummaryHero } from "@/components/summary/summary-hero";
import { BlogReveal } from "@/components/summary/blog-reveal";
import { getFeaturedEdition, getEditionById } from "@/features/editions/edition-content";
import { getAuthSession } from "@/lib/auth-session";
import { hasPremium } from "@/lib/premium";
import { getEditionSummaryData } from "@/features/summery/edition-summary-data.server";
import "../../marketing.css";

type PageProps = { searchParams: Promise<{ edition?: string | string[] }> };

export default async function SummaryPage({ searchParams }: PageProps) {
  const { edition: requestedId } = await searchParams;

  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const featured = await getFeaturedEdition();
  const requested = typeof requestedId === "string" ? await getEditionById(requestedId) : null;
  const edition = requested ?? featured;
  if (!edition) redirect("/map");

  if (edition.id !== featured?.id && !hasPremium(session.user.id)) redirect("/pricing");

  const { totals, totalStages, items } = await getEditionSummaryData(userId, edition);

  return (
    <MobileContainer>
      <Navbar />
      <main>
        <SummaryHero
          editionTitle={edition.title}
          totalStages={totalStages}
          category={edition.category ?? ""}
          score={totals.score}
          correctAnswers={totals.correctAnswers}
          totalAnswers={totals.totalAnswers}
        />
        <BlogReveal items={items} />
      </main>
      <BottomNav />
    </MobileContainer>
  );
}