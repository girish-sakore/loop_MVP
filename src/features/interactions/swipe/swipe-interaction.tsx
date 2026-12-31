"use client";

import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import type { SwipeStage, StageHints } from "@/types/gameplay";
import { STAGE_GROUP } from "@/features/gameplay/hints/registry";
import { HintButton } from "@/components/hints/hint-button";
import { HintSheet } from "@/components/hints/hint-sheet";

const SWIPE_THRESHOLD = 120;

type Props = {
  stage: SwipeStage;
  onAnswer: (payload: { correct: boolean; feedback: string }) => void;
  disabled?: boolean;
  retryCount?: number;
  showIntro?: boolean;
  onIntroComplete?: () => void;
  hints?: StageHints;
};

type Direction = "left" | "right";

export function SwipeInteractionPlaceholder({
  stage,
  onAnswer,
  disabled,
  retryCount = 0,
  showIntro = true,
  onIntroComplete,
  hints,
}: Props) {
  const answered = useRef(false);
  const [sheet, setSheet] = useState(false);
  const group = hints?.group(STAGE_GROUP);
  const hintGroup = group?.anonymous ? undefined : group;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-250, 250], [-10, 10]);
  const leftOpacity = useTransform(x, [-140, -30], [1, 0]);
  const rightOpacity = useTransform(x, [30, 140], [0, 1]);

  const statement = stage.statement?.trim();
  const showStatement = !!statement && statement !== stage.card.title.trim();

  useEffect(() => {
    answered.current = false;

    animate(x, 0, {
      type: "spring",
      stiffness: 320,
      damping: 24,
    });
  }, [retryCount, stage.id, x]);

  function startGame() {
    if (disabled) return;
    onIntroComplete?.();
  }

  function resetCard() {
    animate(x, 0, {
      type: "spring",
      stiffness: 320,
      damping: 24,
    });
  }

  function openHint() {
    if (disabled || answered.current || !hintGroup?.exists) return;
    if (hintGroup.usedCount === 0 && !hintGroup.reveal()) return;
    setSheet(true);
  }

  function finish(direction: Direction) {
    if (disabled || answered.current) return;

    answered.current = true;

    animate(x, direction === "right" ? 620 : -620, {
      duration: 0.24,
      ease: "easeIn",
    });

    const correct = direction === stage.correctDirection;

    setTimeout(() => {
      onAnswer({
        correct,
        feedback: correct
          ? stage.feedback.correct
          : stage.feedback.incorrect,
      });
    }, 190);
  }

  if (showIntro) {
    return <SwipeIntro stage={stage} onStart={startGame} />;
  }

  return (
    <div className="flex h-[calc(100dvh-86px)] w-full flex-col overflow-hidden bg-[#FDF9F1] px-4 pb-4 pt-6 text-[#2B2A25]">
      <div className="mb-2 flex shrink-0 flex-col items-center gap-4 px-4 text-center">
        <Tag>Swipe Challenge</Tag>
        <h1 className="font-display max-w-[360px] text-[27px] leading-none">
          {stage.question}
        </h1>
      </div>

      {/* Scrolls only if the card is taller than the space available */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden py-3">
        <div className="relative my-auto flex w-full min-w-0 shrink-0 justify-center px-3 pb-2">
          <motion.div
            className="pointer-events-none absolute left-0 top-8 z-20 rounded-full border-[3px] border-[#2B2A25] bg-[#FFFDF7] px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-[#2B2A25] shadow-[0_3px_0_#2B2A25]"
            style={{ opacity: leftOpacity, rotate: -8 }}
          >
            {stage.left.label}
          </motion.div>

          <motion.div
            className="pointer-events-none absolute right-0 top-8 z-20 rounded-full border-[3px] border-[#2B2A25] bg-[#85CB57] px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-[#0B0B0B] shadow-[0_3px_0_#2B2A25]"
            style={{ opacity: rightOpacity, rotate: 8 }}
          >
            {stage.right.label}
          </motion.div>

          <motion.div
            drag={disabled ? false : "x"}
            dragElastic={0.16}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => {
              if (disabled) return;

              if (info.offset.x > SWIPE_THRESHOLD) {
                finish("right");
              } else if (info.offset.x < -SWIPE_THRESHOLD) {
                finish("left");
              } else {
                resetCard();
              }
            }}
            className="relative flex min-h-[min(52dvh,430px)] w-full max-w-[330px] cursor-grab select-none flex-col overflow-hidden rounded-[22px] border-[3px] border-[#2B2A25] bg-[#FFFDF7] text-left shadow-[0_8px_0_rgba(43,42,37,0.18)] active:cursor-grabbing"
            initial={{ scale: 0.96, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{
              type: "spring",
              stiffness: 280,
              damping: 24,
            }}
            style={{ x, rotate, touchAction: "pan-y" }}
          >
            {/* Image takes the leftover height, never less than 150px */}
            <div className="relative min-h-[150px] flex-1 border-b-[3px] border-[#2B2A25]">
              <SwipeCardMedia
                image={stage.card.image}
                title={stage.card.title}
                className="absolute inset-0 h-full"
              />
            </div>

            {/* Text is at least 30% of the base card, and grows with content */}
            <div className="flex min-h-[min(15.6dvh,129px)] shrink-0 flex-col items-center justify-center bg-[#FFFDF7] px-5 py-4 text-center">
              {stage.card.subtitle ? (
                <span className="mb-2 max-w-full rounded-full border-2 border-[#2B2A25] bg-[#53BCD1] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider leading-none">
                  {stage.card.subtitle}
                </span>
              ) : null}

              <h2
                className={`font-display leading-tight ${
                  stage.card.title.length > 70 ? "text-[20px]" : "text-[24px]"
                }`}
              >
                {stage.card.title}
              </h2>

              {showStatement ? (
                <p className="mt-2 text-[15px] font-semibold leading-snug text-[#5C5849]">
                  {statement}
                </p>
              ) : null}
            </div>
          </motion.div>
        </div>
      </div>

      <div className="flex shrink-0 items-stretch gap-3 border-t-[3px] border-[#2B2A25] pt-4">
        <div className="grid flex-1 grid-cols-2 gap-3">
          <ChoiceHint
            direction="left"
            label={stage.left.label}
            onClick={() => finish("left")}
            disabled={disabled}
          />
          <ChoiceHint
            direction="right"
            label={stage.right.label}
            onClick={() => finish("right")}
            disabled={disabled}
          />
        </div>
        <HintButton group={hintGroup} onOpen={openHint} disabled={disabled} />
      </div>
      <HintSheet open={sheet} group={hintGroup} onClose={() => setSheet(false)} />
    </div>
  );
}

function SwipeIntro({
  stage,
  onStart,
}: {
  stage: SwipeStage;
  onStart: () => void;
}) {
  return (
    <div className="relative flex min-h-[calc(100dvh-86px)] flex-col overflow-hidden bg-[#FDF9F1] px-5 pb-10 pt-8 text-[#2B2A25]">
      <motion.div
        aria-hidden
        className="absolute left-[10%] top-[29%] rounded-full border-[3px] border-[#2B2A25] bg-[#FFFDF7] px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-[#2B2A25] shadow-[0_3px_0_#2B2A25]"
        initial={{ opacity: 0, x: 18, rotate: -8 }}
        animate={{ opacity: [0, 1, 0.65], x: [18, -4, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 0.8 }}
      >
        {stage.left.label}
      </motion.div>
      <motion.div
        aria-hidden
        className="absolute right-[10%] top-[29%] rounded-full border-[3px] border-[#2B2A25] bg-[#85CB57] px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-[#0B0B0B] shadow-[0_3px_0_#2B2A25]"
        initial={{ opacity: 0, x: -18, rotate: 8 }}
        animate={{ opacity: [0.65, 1, 0], x: [0, 4, -18] }}
        transition={{
          duration: 1.8,
          repeat: Infinity,
          repeatDelay: 0.8,
          delay: 0.9,
        }}
      >
        {stage.right.label}
      </motion.div>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.2, 0.9, 0.2, 1] }}
          className="mb-8"
        >
          <Tag>Swipe Challenge</Tag>
        </motion.div>

        <div className="relative mb-8 flex h-[230px] w-full max-w-[360px] justify-center">
          <motion.div
            className="relative grid h-[210px] w-[176px] grid-rows-[116px_minmax(0,1fr)] overflow-hidden rounded-[22px] border-[3px] border-[#2B2A25] bg-[#FFFDF7] shadow-[0_8px_0_rgba(43,42,37,0.18)]"
            initial={{ opacity: 0, y: 18, rotate: 0 }}
            animate={{
              opacity: 1,
              y: [18, 0, 0, 0],
              rotate: [0, -4, 4, 0],
            }}
            transition={{
              opacity: { duration: 0.22 },
              y: { duration: 0.35, ease: [0.2, 0.9, 0.2, 1] },
              rotate: { duration: 2.6, repeat: Infinity, repeatDelay: 0.4 },
            }}
          >
            <SwipeCardMedia
              image={stage.card.image}
              title={stage.card.title}
              className="h-full border-b-[3px] border-[#2B2A25]"
            />
            <div className="flex min-h-0 flex-col justify-center bg-[#FFFDF7] px-4 py-2 text-center text-[#2B2A25]">
              <span className="font-display line-clamp-3 text-[17px] leading-tight">
                {stage.card.title}
              </span>
              <span className="mt-1 text-[12px] font-semibold leading-tight text-[#5C5849]">
                Decide fast
              </span>
            </div>
          </motion.div>
        </div>

        <motion.div
          className="mb-10 text-center"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.36, duration: 0.28 }}
        >
          <h1 className="font-display mx-auto max-w-[360px] text-[30px] leading-none">
            {stage.question}
          </h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[15px] font-semibold leading-snug text-[#5C5849]">
            Read the card, then swipe left for {stage.left.label} or right for{" "}
            {stage.right.label}.
          </p>
        </motion.div>
      </div>

      <motion.button
        type="button"
        onClick={onStart}
        className="relative h-14 w-full max-w-[340px] self-center rounded-full border-[3px] border-[#2B2A25] bg-[#85CB57] text-[16px] font-extrabold text-[#0B0B0B] shadow-[0_4px_0_#2B2A25] transition active:translate-y-0.5 active:shadow-[0_2px_0_#2B2A25]"
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileTap={{ y: 4, boxShadow: "0 2px 0 #2B2A25" }}
        transition={{ delay: 0.52, duration: 0.3, ease: [0.2, 0.9, 0.2, 1] }}
      >
        Play
      </motion.button>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex rounded-full border-[3px] border-[#2B2A25] bg-[#53BCD1] px-4 py-1 text-[11px] font-extrabold uppercase tracking-widest text-[#2B2A25] shadow-[0_3px_0_#2B2A25]">
      {children}
    </span>
  );
}

function SwipeCardMedia({
  image,
  title,
  className,
}: {
  image?: string;
  title: string;
  className?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  if (image && !imageFailed) {
    return (
      <img
        src={image}
        alt=""
        onError={() => setImageFailed(true)}
        className={`w-full object-cover ${className ?? ""} pointer-events-none select-none`}
      />
    );
  }

  return (
    <div
      className={`flex w-full flex-col items-center justify-center bg-[#F3ECE2] text-[#2B2A25] ${className ?? ""}`}
      aria-label={title}
    >
      <span className="material-symbols-outlined text-[56px]">swipe</span>
      <span className="mt-1 text-[11px] font-extrabold uppercase tracking-wider text-[#5C5849]">
        Swipe Card
      </span>
    </div>
  );
}

function ChoiceHint({
  direction,
  label,
  onClick,
  disabled,
}: {
  direction: Direction;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const isLeft = direction === "left";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-w-0 cursor-pointer touch-manipulation items-center text-left transition active:translate-y-0.5 active:shadow-[0_1px_0_#2B2A25] disabled:cursor-not-allowed disabled:opacity-50 gap-2 rounded-full border-[3px] border-[#2B2A25] px-3 py-3 text-[14px] font-extrabold text-[#2B2A25] shadow-[0_3px_0_#2B2A25] ${
        isLeft ? "bg-[#FFFDF7]" : "bg-[#85CB57]"
      }`}
    >
      {isLeft ? (
        <span className="material-symbols-outlined text-[18px]">
          keyboard_double_arrow_left
        </span>
      ) : null}
      <span className="min-w-0 truncate">{label}</span>
      {!isLeft ? (
        <span className="material-symbols-outlined ml-auto text-[18px]">
          keyboard_double_arrow_right
        </span>
      ) : null}
    </button>
  );
}