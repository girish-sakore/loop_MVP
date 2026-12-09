import { prisma } from "@/lib/db";

export type ProgressStatus = "not_started" | "in_progress" | "completed";

const normalizeProgressStatus = (status: string): ProgressStatus => {
  const normalized = status.toLowerCase();
  return normalized === "completed" || normalized === "in_progress" ? normalized : "not_started";
};

export type EditionProgress = {
  status: ProgressStatus;
  currentNodeIndex: number;
  score: number;
  correctAnswers: number;
  totalAnswers: number;
  startedAt: Date | null;
  completedAt: Date | null;
};

export type NodeProgress = {
  status: ProgressStatus;
  currentSubStage: number;
  attemptsRemaining: number | null;
  stagePassed: boolean;
  score: number;
  correctAnswers: number;
  totalAnswers: number;
  answerResults: unknown;
  stars: number;
  hintsUsed: unknown;
  startedAt: Date | null;
  completedAt: Date | null;
};

export async function getUserEditionProgress(userId: string, editionId: string): Promise<EditionProgress> {
  const progress = await prisma.userEditionProgress.findUnique({
    where: { userId_editionId: { userId, editionId } },
  });
  if (!progress) {
    return { status: "not_started", currentNodeIndex: 0, score: 0, correctAnswers: 0, totalAnswers: 0, startedAt: null, completedAt: null };
  }
  return {
    ...progress,
    status: normalizeProgressStatus(progress.status),
  };
}

// Batch fetch — map-content.ts needs progress for every node in one query, not N queries
export async function getAllUserNodeProgress(userId: string, editionId: string): Promise<Map<string, NodeProgress>> {
  const rows = await prisma.userNodeProgress.findMany({ where: { userId, editionId } });
  return new Map(
    rows.map((r) => [
      r.nodeId,
      {
        ...r,
        status: normalizeProgressStatus(r.status),
        attemptsRemaining: r.attemptsRemaining ?? null,
      },
    ]),
  );
}

export async function getUserNodeProgress(userId: string, editionId: string, nodeId: string): Promise<NodeProgress> {
  const progress = await prisma.userNodeProgress.findUnique({
    where: { userId_editionId_nodeId: { userId, editionId, nodeId } },
  });
  if (!progress) {
    return { status: "not_started", currentSubStage: 0, attemptsRemaining: null, stagePassed: false, score: 0, correctAnswers: 0, totalAnswers: 0, answerResults: {}, stars: 0, hintsUsed: {}, startedAt: null, completedAt: null };
  }
  return {
    ...progress,
    status: normalizeProgressStatus(progress.status),
  };
}
/** One grouped query for the library: completed node count per edition. */
export async function getCompletedCountsByEdition(userId: string): Promise<Map<string, number>> {
  const rows = await prisma.userNodeProgress.groupBy({
    by: ["editionId"],
    where: { userId, status: "completed" },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.editionId, r._count._all]));
}