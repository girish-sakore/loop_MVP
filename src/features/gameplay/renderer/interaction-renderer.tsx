// features/gameplay/renderer/interaction-renderer.tsx
// Replace everything from the first import down to (and including) the BorderHopInteraction
// const with this block. The rest of the file (props type, the switch) stays exactly the same.

"use client";
import { useMemo } from "react";
import dynamic from "next/dynamic";
import { mapImages } from "@/lib/image-refs";
import { assetUrl } from "@/lib/assets";
import type { InteractionState } from "@/features/gameplay/progress/resume";
import type { Stage, StageHints } from "@/types/gameplay";
import { STAGE_GROUP } from "@/features/gameplay/hints/registry";

// Same colour as the gameplay shell, so a chunk that is still loading shows no flash.
function InteractionFallback() {
  return <div aria-hidden="true" className="min-h-[calc(100dvh-86px)] bg-[#f6f2ec]" />;
}

// next/dynamic needs the import() and the options object written inline in every call.
const BorderHopInteraction = dynamic(
  () => import("@/features/interactions/border-hop/border-hop-interaction").then((m) => m.BorderHopInteraction),
  { loading: InteractionFallback },
);
const ImageSelectInteraction = dynamic(
  () => import("@/features/interactions/image-select/image-select-interaction").then((m) => m.ImageSelectInteraction),
  { loading: InteractionFallback },
);
const SwipeInteractionPlaceholder = dynamic(
  () => import("@/features/interactions/swipe/swipe-interaction").then((m) => m.SwipeInteractionPlaceholder),
  { loading: InteractionFallback },
);
const FourWaySwipeInteraction = dynamic(
  () => import("@/features/interactions/four-way-swipe/four-way-swipe-interaction").then((m) => m.FourWaySwipeInteraction),
  { loading: InteractionFallback },
);
const FillBlankInteraction = dynamic(
  () => import("@/features/interactions/fill-blank/fill-blank-interaction").then((m) => m.FillBlankInteraction),
  { loading: InteractionFallback },
);
const FillBlankTextInteraction = dynamic(
  () => import("@/features/interactions/fill-blank-text/fill-blank-text-interaction").then((m) => m.FillBlankTextInteraction),
  { loading: InteractionFallback },
);
const DragDropInteraction = dynamic(
  () => import("@/features/interactions/drag-drop/drag-drop-interaction").then((m) => m.DragDropInteraction),
  { loading: InteractionFallback },
);
const ClueConnectInteraction = dynamic(
  () => import("@/features/interactions/clue-connect/clue-connect-interaction").then((m) => m.ClueConnectInteraction),
  { loading: InteractionFallback },
);
const ColorMatchInteraction = dynamic(
  () => import("@/features/interactions/color-match/color-match-interaction").then((m) => m.ColorMatchInteraction),
  { loading: InteractionFallback },
);
const MatchPairsInteraction = dynamic(
  () => import("@/features/interactions/match-pairs/match-pairs-interaction").then((m) => m.MatchPairsInteraction),
  { loading: InteractionFallback },
);
const TimelineBuilder = dynamic(
  () => import("@/features/interactions/timeline-builder/timeline-builder").then((m) => m.TimelineBuilder),
  { loading: InteractionFallback },
);
const WordRootInteraction = dynamic(
  () => import("@/features/interactions/word-root/word-root-interaction").then((m) => m.WordRootInteraction),
  { loading: InteractionFallback },
);
const ReorderInteractionPlaceholder = dynamic(
  () => import("@/features/interactions/reorder/reorder-interaction").then((m) => m.ReorderInteractionPlaceholder),
  { loading: InteractionFallback },
);
const ImageTextSAnswerInteraction = dynamic(
  () => import("@/features/interactions/image-text-sanswer/image-text-sanswer-interaction").then((m) => m.ImageTextSAnswerInteraction),
  { loading: InteractionFallback },
);
const DragMatchPairsInteraction = dynamic(
  () => import("@/features/interactions/drag-match-pairs/drag-match-pairs-interaction").then((m) => m.DragMatchPairsInteraction),
  { loading: InteractionFallback },
);

type InteractionRendererProps = {
  stage: Stage;
  stages?: Stage[];
  disabled?: boolean;
  retryCount?: number;
  attemptsRemaining?: number;
  onAnswer: (payload: {
    correct: boolean;
    feedback: string;
    points?: number;
    singlePass?: boolean;
    allowSkip?: boolean;
    results?: Array<{ questionId: string; isCorrect: boolean; points: number }>;
  }) => void;
  showIntro: boolean;
  onIntroComplete: () => void;
  hints?: StageHints;
  interactionState?: InteractionState;
  onInteractionStateChange?: (state: InteractionState) => void;
  editionTitle?: string; // for guide screen to have edition title.
  inputMode?: "letters" | "text"; //for in text or letter input mode in fill-blank-text interaction
};

export function InteractionRenderer({
  stage: rawStage,
  stages,
  disabled,
  retryCount = 0,
  attemptsRemaining,
  onAnswer,
  showIntro,
  onIntroComplete,
  hints,
  interactionState,
  onInteractionStateChange,
  editionTitle, // new
  inputMode,
}: InteractionRendererProps) {
  const stage = useMemo(() => mapImages(rawStage, assetUrl), [rawStage]);
  const legacy = hints?.group(STAGE_GROUP);

  switch (stage.type) {
    case "border-hop":
      return (
        <BorderHopInteraction
          key={`${stage.id}:${retryCount}`}
          stage={stage}
          disabled={disabled}
          attemptsRemaining={attemptsRemaining}
          onAnswer={onAnswer}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hintsRemaining={legacy?.remaining ?? 0}
          onUseHint={() => { legacy?.reveal(); }}
          interactionState={interactionState}
          onInteractionStateChange={onInteractionStateChange}
        />
      );
    case "image-select":
      return (
        <ImageSelectInteraction
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hints={hints}
        />
      );
    case "swipe":
      return (
        <SwipeInteractionPlaceholder
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hints={hints}
        />
      );
    case "four-way-swipe":
      return (
        <FourWaySwipeInteraction
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hints={hints}
        />
      );
    case "fill-blank":
      return (
        <FillBlankInteraction
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          hints={hints}
        />
      );
    case "fill-blank-text":
      return (
        <FillBlankTextInteraction
          key={`${stage.id}:${retryCount}`} // retry remounts with a fresh deck
          stages={(stages ?? [stage]).filter((item): item is Extract<Stage, { type: "fill-blank-text" }> => item.type === "fill-blank-text")}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hints={hints}
          interactionState={interactionState}
          onInteractionStateChange={onInteractionStateChange}
          inputMode={inputMode}
        />
      );
    case "drag-drop":
      return (
        <DragDropInteraction
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hintsRemaining={legacy?.remaining ?? 0}
          onUseHint={() => { legacy?.reveal(); }}
        />
      );
    case "clue-connect":
      return (
        <ClueConnectInteraction
          key={`${stage.id}:${retryCount}`}
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
        />
      );
    case "color-match":
      return (
        <ColorMatchInteraction
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
        />
      );
    case "match-pairs":
      return (
        <MatchPairsInteraction
          key={stage.id}
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          attemptsRemaining={attemptsRemaining}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
        />
      );
    case "timeline-builder":
      return <TimelineBuilder
        key={`${stage.id}:${retryCount}`}
        stage={stage}
        onAnswer={onAnswer}
        disabled={disabled}
        retryCount={retryCount}
        showIntro={showIntro}
        onIntroComplete={onIntroComplete}
        hints={hints}
        interactionState={interactionState}
        onInteractionStateChange={onInteractionStateChange}
      />;
    case "word-root":
      return (
        <WordRootInteraction
          key={`${stage.id}:${retryCount}`}
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
        />
      );
    case "reorder":
      return <ReorderInteractionPlaceholder
        stage={stage}
        onAnswer={onAnswer}
        disabled={disabled}
        retryCount={retryCount}
      />;
    case "image-text-answer":
      return (
        <ImageTextSAnswerInteraction
          key={`${stage.id}:${retryCount}`}
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
          hints={hints}
          editionTitle={editionTitle}
        />
      );
    case "drag-match-pairs":
      return (
        <DragMatchPairsInteraction
          key={stage.id}
          stage={stage}
          onAnswer={onAnswer}
          disabled={disabled}
          retryCount={retryCount}
          attemptsRemaining={attemptsRemaining}
          showIntro={showIntro}
          onIntroComplete={onIntroComplete}
        />
      );
    default:
      return null;
  }
}
