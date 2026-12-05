import { notFound, redirect } from "next/navigation";
import { MobileContainer } from "@/components/layout/mobile-container";
import { GameplayEngine } from "@/features/gameplay/engine/gameplay-engine";
import { getAuthSession } from "@/lib/auth-session";
import { hasPremium } from "@/lib/premium";
import { getEditionById } from "@/features/editions/edition-content";
import { orderNodes } from "@/features/editions/node-order";
import { buildStages } from "@/features/gameplay/stages";
import { parseReplayTotals } from "@/features/replay/totals";

type PageProps = {
  params: Promise<{ editionId: string; nodeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ReplayNodePage({ params, searchParams }: PageProps) {
  const { editionId, nodeId } = await params;

  const session = await getAuthSession();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;
  if (!hasPremium(session.user)) redirect("/pricing");

  const edition = await getEditionById(editionId);
  if (!edition) notFound();

  const ordered = orderNodes(edition.nodes);
  const index = ordered.findIndex((n) => n.id === nodeId);
  if (index === -1) notFound();

  const node = ordered[index];
  const next = ordered[index + 1] ?? null;
  const totals = parseReplayTotals(await searchParams);

  return (
    <MobileContainer>
      <GameplayEngine
        editionId={edition.id}
        editionTitle={edition.title}
        nodeId={node.id}
        stages={buildStages(node)}
        inputMode={node.inputMode === "text" ? "text" : "letters"}
        mode="replay"
        replayNextNodeId={next?.id ?? null}
        replayTotals={totals}
        userId={userId}
      />
    </MobileContainer>
  );
}