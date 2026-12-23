import type { Stage } from "@/types/gameplay";

export const loadBorderHop = () => import("@/features/interactions/border-hop/border-hop-interaction").then((m) => m.BorderHopInteraction);
export const loadImageSelect = () => import("@/features/interactions/image-select/image-select-interaction").then((m) => m.ImageSelectInteraction);
export const loadSwipe = () => import("@/features/interactions/swipe/swipe-interaction").then((m) => m.SwipeInteractionPlaceholder);
export const loadFourWaySwipe = () => import("@/features/interactions/four-way-swipe/four-way-swipe-interaction").then((m) => m.FourWaySwipeInteraction);
export const loadFillBlank = () => import("@/features/interactions/fill-blank/fill-blank-interaction").then((m) => m.FillBlankInteraction);
export const loadFillBlankText = () => import("@/features/interactions/fill-blank-text/fill-blank-text-interaction").then((m) => m.FillBlankTextInteraction);
export const loadDragDrop = () => import("@/features/interactions/drag-drop/drag-drop-interaction").then((m) => m.DragDropInteraction);
export const loadClueConnect = () => import("@/features/interactions/clue-connect/clue-connect-interaction").then((m) => m.ClueConnectInteraction);
export const loadColorMatch = () => import("@/features/interactions/color-match/color-match-interaction").then((m) => m.ColorMatchInteraction);
export const loadMatchPairs = () => import("@/features/interactions/match-pairs/match-pairs-interaction").then((m) => m.MatchPairsInteraction);
export const loadTimelineBuilder = () => import("@/features/interactions/timeline-builder/timeline-builder").then((m) => m.TimelineBuilder);
export const loadWordRoot = () => import("@/features/interactions/word-root/word-root-interaction").then((m) => m.WordRootInteraction);
export const loadReorder = () => import("@/features/interactions/reorder/reorder-interaction").then((m) => m.ReorderInteractionPlaceholder);
export const loadImageTextAnswer = () => import("@/features/interactions/image-text-sanswer/image-text-sanswer-interaction").then((m) => m.ImageTextSAnswerInteraction);
export const loadDragMatchPairs = () => import("@/features/interactions/drag-match-pairs/drag-match-pairs-interaction").then((m) => m.DragMatchPairsInteraction);

const preloaders: Partial<Record<Stage["type"], () => Promise<unknown>>> = {
  "border-hop": loadBorderHop,
  "image-select": loadImageSelect,
  swipe: loadSwipe,
  "four-way-swipe": loadFourWaySwipe,
  "fill-blank": loadFillBlank,
  "fill-blank-text": loadFillBlankText,
  "drag-drop": loadDragDrop,
  "clue-connect": loadClueConnect,
  "color-match": loadColorMatch,
  "match-pairs": loadMatchPairs,
  "timeline-builder": loadTimelineBuilder,
  "word-root": loadWordRoot,
  reorder: loadReorder,
  "image-text-answer": loadImageTextAnswer,
  "drag-match-pairs": loadDragMatchPairs,
};

/** Start downloading a stage type's chunk. Safe to call repeatedly; failures are ignored. */
export function preloadInteraction(type: Stage["type"] | undefined) {
  if (!type) return;
  void preloaders[type]?.().catch(() => { });
}