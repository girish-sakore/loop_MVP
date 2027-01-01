import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getAuthSession } from "@/lib/auth-session";
import { FEEDBACK_TAG_IDS } from "@/features/feedback/constants";

const feedbackSchema = z.object({
  editionId: z.string().min(1),
  nodeId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  difficulty: z.enum(["TOO_EASY", "JUST_RIGHT", "TOO_HARD"]),
  learned: z.enum(["YES", "A_LITTLE", "NO"]),
  wantMore: z.enum(["YES", "MAYBE", "NO"]),
  hasWrongAnswer: z.boolean(),
  tags: z.array(z.enum(FEEDBACK_TAG_IDS)).max(FEEDBACK_TAG_IDS.length).default([]),
  comment: z.string().trim().max(500).nullish(),
  details: z.string().trim().max(1000).nullish(),
});

function findNodeType(snapshot: unknown, nodeId: string): string | null {
  const nodes = (snapshot as { nodes?: unknown } | null)?.nodes;
  if (!Array.isArray(nodes)) return null;
  const node = nodes.find((n) => (n as { id?: unknown })?.id === nodeId) as
    | { type?: unknown }
    | undefined;
  return node && typeof node.type === "string" ? node.type : null;
}

export async function POST(req: Request) {
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = feedbackSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid feedback" }, { status: 400 });
  }
  const input = parsed.data;

  const edition = await prisma.edition.findUnique({
    where: { id: input.editionId },
    select: { status: true, snapshot: true },
  });
  if (!edition?.snapshot || edition.status !== "SCHEDULED") {
    return NextResponse.json({ error: "edition not found" }, { status: 404 });
  }

  const gameType = findNodeType(edition.snapshot, input.nodeId);
  if (!gameType) return NextResponse.json({ error: "unknown node" }, { status: 400 });

  const progress = await prisma.userNodeProgress.findUnique({
    where: {
      userId_editionId_nodeId: { userId, editionId: input.editionId, nodeId: input.nodeId },
    },
    select: { status: true, score: true, correctAnswers: true, totalAnswers: true },
  });
  if (progress?.status !== "completed") {
    return NextResponse.json({ error: "play this game first" }, { status: 403 });
  }

  // Coarse platform only. The user-agent string is read here and never stored.
  const ua = req.headers.get("user-agent") ?? "";
  const platform = /Mobi|Android|iPhone|iPad/i.test(ua) ? "mobile" : "desktop";

  const fields = {
    rating: input.rating,
    difficulty: input.difficulty,
    learned: input.learned,
    wantMore: input.wantMore,
    hasWrongAnswer: input.hasWrongAnswer,
    tags: input.tags,
    comment: input.comment || null,
    details: input.details || null,
    context: {
      gameType,
      score: progress.score,
      correctAnswers: progress.correctAnswers,
      totalAnswers: progress.totalAnswers,
      platform,
    },
  };

  await prisma.gameFeedback.upsert({
    where: { userId_gameId: { userId, gameId: input.nodeId } },
    create: { userId, editionId: input.editionId, gameId: input.nodeId, ...fields },
    update: fields,
  });

  return NextResponse.json({ ok: true });
}