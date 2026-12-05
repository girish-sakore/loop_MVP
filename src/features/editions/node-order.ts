import { GAME_ORDER } from "@/lib/matchbox/game-order";

const rank = new Map<string, number>(GAME_ORDER.map((type, i) => [type, i]));

/** Play order shared by the map, replay start, and replay steps. */
export function orderNodes<T extends { type: string }>(nodes: readonly T[]): T[] {
  return [...nodes].sort((a, b) => (rank.get(a.type) ?? 999) - (rank.get(b.type) ?? 999));
}