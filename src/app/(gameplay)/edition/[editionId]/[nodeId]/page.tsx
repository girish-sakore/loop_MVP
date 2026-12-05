import { notFound, redirect } from "next/navigation";
import { MobileContainer } from "@/components/layout/mobile-container";
import { GameplayEngine } from "@/features/gameplay/engine/gameplay-engine";
import { getAuthSession } from "@/lib/auth-session";
import { getUserNodeProgress } from "@/lib/edition-progress";
import { getEditionById, getFeaturedEdition } from "@/features/editions/edition-content";
import { hasPremium } from "@/lib/premium";
import { buildStages } from "@/features/gameplay/stages";
import { sanitizeAnswerResults, sanitizeHintsUsed } from "@/features/gameplay/progress/resume";

type PageProps = { params: Promise<{ editionId: string; nodeId: string }> };

export default async function NodeGameplayPage({ params }: PageProps) {
  const { editionId, nodeId } = await params;

  const session = await getAuthSession();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;
  const premium = hasPremium(session.user);

  const [edition, featured] = await Promise.all([getEditionById(editionId), getFeaturedEdition()]);
  if (!edition) notFound();

  // Only the featured edition is played as normal progress. Everything else is replay.
  if (edition.id !== featured?.id) redirect(`/replay/${editionId}`);

  const node = edition.nodes.find((n) => n.id === nodeId);
  if (!node) notFound();
  if (node.isPremium && !premium) redirect("/pricing");

  const progress = await getUserNodeProgress(userId, editionId, nodeId);
  if (progress.status === "completed") {
    redirect(premium ? `/replay/${editionId}/${nodeId}` : "/map");
  }

  const resume = progress.status === "in_progress" ? progress : null;
  const stages = buildStages(node);

  return (
    <MobileContainer>
      <GameplayEngine
        editionId={edition.id}
        editionTitle={edition.title}
        nodeId={node.id}
        stages={stages}
        inputMode={node.inputMode === "text" ? "text" : "letters"}
        mode="normal"
        initialStage={resume?.currentSubStage ?? 0}
        initialProgress={
          resume
            ? {
                currentStage: resume.currentSubStage,
                attemptsRemaining:
                  resume.attemptsRemaining ?? (stages[resume.currentSubStage]?.attemptsAllowed ?? 0),
                stagePassed: resume.stagePassed,
                score: resume.score,
                correctAnswers: resume.correctAnswers,
                totalAnswers: resume.totalAnswers,
                answerResults: sanitizeAnswerResults(resume.answerResults),
                hintsUsed: sanitizeHintsUsed(resume.hintsUsed),
              }
            : undefined
        }
        userId={userId}
      />
    </MobileContainer>
  );
}