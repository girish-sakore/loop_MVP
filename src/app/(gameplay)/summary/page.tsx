import { redirect } from "next/navigation";
import { MobileContainer } from "@/components/layout/mobile-container";
import BottomNav from "@/components/layout/bottom-nav";
import Navbar from "@/components/layout/navbar-server";
import { SummaryHero } from "@/components/summary/summary-hero";
import { BlogReveal } from "@/components/summary/blog-reveal";
import { FeedbackButton, type FeedbackValues } from "@/components/feedback/feedback-button";
import { getFeaturedEdition, getEditionById } from "@/features/editions/edition-content";
import { getAuthSession } from "@/lib/auth-session";
import { hasPremium } from "@/lib/premium";
import { prisma } from "@/lib/db";
import { getEditionSummaryData } from "@/features/summery/edition-summary-data.server";
import type { FeedbackTag } from "@/features/feedback/constants";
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

  // Feedback only for the featured edition (first normal play).

  const isFeatured = edition.id === featured?.id;
  const nodeIds: string[] = isFeatured ? edition.nodes.map((node) => node.id) : [];

  const existing = nodeIds.length
    ? await prisma.gameFeedback.findMany({
        where: { userId, editionId: edition.id },
        select: {
          gameId: true,
          rating: true,
          difficulty: true,
          learned: true,
          wantMore: true,
          hasWrongAnswer: true,
          tags: true,
          comment: true,
          details: true,
        },
      })
    : [];

  const initialByNode = new Map<string, FeedbackValues>(
    existing.map((row) => [
      row.gameId,
      {
        rating: row.rating,
        difficulty: row.difficulty,
        learned: row.learned,
        wantMore: row.wantMore,
        hasWrongAnswer: row.hasWrongAnswer,
        tags: row.tags as FeedbackTag[],
        comment: row.comment ?? "",
        details: row.details ?? "",
      },
    ]),
  );

  const feedbackFooter = nodeIds.length
    ? nodeIds.map((nodeId) => (
        <FeedbackButton
          key={nodeId}
          editionId={edition.id}
          nodeId={nodeId}
          initial={initialByNode.get(nodeId) ?? null}
        />
      ))
    : undefined;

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
          footer={feedbackFooter}
        />
        <BlogReveal items={items} />
      </main>
      <BottomNav />
    </MobileContainer>
  );
}