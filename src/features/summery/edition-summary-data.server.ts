import "server-only";
import { prisma } from "@/lib/db";
import { sanitizeAnswerResults, type AnswerResults } from "@/features/gameplay/progress/resume";
import { stageQuestions } from "@/features/gameplay/scoring";
import { orderNodes } from "@/features/editions/node-order";
import { buildSummaryItems } from "./build-summary-items";
import type { Edition } from "@/types/gameplay";

export type EditionTotals = { score: number; correctAnswers: number; totalAnswers: number };

/** Sums the stored per-node rows for one edition. Stored rows hold each node's best result. */
export async function getEditionSummaryData(userId: string, edition: Edition) {
  const rows = await prisma.userNodeProgress.findMany({
    where: { userId, editionId: edition.id, nodeId: { in: edition.nodes.map((n) => n.id) } },
    select: { nodeId: true, score: true, correctAnswers: true, totalAnswers: true, answerResults: true },
  });

  const totals = rows.reduce<EditionTotals>(
    (acc, r) => ({
      score: acc.score + r.score,
      correctAnswers: acc.correctAnswers + r.correctAnswers,
      totalAnswers: acc.totalAnswers + r.totalAnswers,
    }),
    { score: 0, correctAnswers: 0, totalAnswers: 0 },
  );

  const totalStages = edition.nodes.reduce(
    (sum, n) =>
      sum +
      (n.subStages?.length
        ? n.subStages.reduce((s, stage) => s + stageQuestions(stage).length, 0)
        : 1),
    0,
  );

  const resultsByNode: Record<string, AnswerResults> = Object.fromEntries(
    rows.map((r) => [r.nodeId, sanitizeAnswerResults(r.answerResults)]),
  );
  const items = buildSummaryItems(orderNodes(edition.nodes), resultsByNode);

  return { totals, totalStages, items };
}