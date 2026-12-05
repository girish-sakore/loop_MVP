// Running totals for one replay, carried in the URL between nodes.
// Display only. Nothing here is stored or trusted for scoring.

export type ReplayTotals = { score: number; correct: number; total: number };
export type ReplayAttempt = { score: number; correctAnswers: number; totalAnswers: number };

export const EMPTY_REPLAY_TOTALS: ReplayTotals = { score: 0, correct: 0, total: 0 };

type SearchParams = Record<string, string | string[] | undefined>;

const toCount = (value: string | string[] | undefined) => {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
};

export function parseReplayTotals(params: SearchParams): ReplayTotals {
  return { score: toCount(params.s), correct: toCount(params.c), total: toCount(params.t) };
}

export function addAttempt(totals: ReplayTotals, attempt: ReplayAttempt): ReplayTotals {
  return {
    score: totals.score + attempt.score,
    correct: totals.correct + attempt.correctAnswers,
    total: totals.total + attempt.totalAnswers,
  };
}

export function replayTotalsQuery(totals: ReplayTotals): string {
  return new URLSearchParams({
    s: String(totals.score),
    c: String(totals.correct),
    t: String(totals.total),
  }).toString();
}