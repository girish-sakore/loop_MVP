"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { ImageSelectStage, StageHints } from "@/types/gameplay";
import { STAGE_GROUP } from "@/features/gameplay/hints/registry";
import { HintButton } from "@/components/hints/hint-button";
import { HintSheet } from "@/components/hints/hint-sheet";

type Props = {
  stage: ImageSelectStage;
  onAnswer: (payload: { correct: boolean; feedback: string }) => void;
  disabled?: boolean;
  retryCount?: number; // increments on each retry → resets selection
  showIntro?: boolean;
  onIntroComplete?: () => void;
  hints?: StageHints;
};

export function ImageSelectInteraction({
  stage,
  onAnswer,
  disabled,
  retryCount = 0,
  showIntro = true,
  onIntroComplete,
  hints,
}: Props) {
  const [sheet, setSheet] = useState(false);
  const [selection, setSelection] = useState<{
    retryCount: number;
    optionId: string | null;
    submitted: boolean;
  }>({ retryCount, optionId: null, submitted: false });
  const selected =
    selection.retryCount === retryCount ? selection.optionId : null;
  const isSubmitted =
    selection.retryCount === retryCount ? selection.submitted : false;
  const group = hints?.group(STAGE_GROUP);
  const hintGroup = group?.anonymous ? undefined : group;

  function openHint() {
    if (disabled || isSubmitted || !hintGroup?.exists) return;
    if (hintGroup.usedCount === 0 && !hintGroup.reveal()) return;
    setSheet(true);
  }

  function startGame() {
    if (disabled) return;
    onIntroComplete?.();
  }

  function handleSelect(optionId: string) {
    if (disabled || isSubmitted) return;
    setSelection({ retryCount, optionId, submitted: false });
  }

  function handleCheckGuess() {
    if (disabled || !selected || isSubmitted) return;
    const option = stage.options.find((opt) => opt.id === selected);
    if (!option) return;

    setSelection({ retryCount, optionId: selected, submitted: true });
    onAnswer({
      correct: option.isCorrect,
      // Wrong-answer feedback names the picture, so swap it when labels are hidden
      feedback:
        stage.hideLabels && !option.isCorrect
          ? "Not quite. Look closely and try another picture."
          : option.feedback,
    });
  }

  if (showIntro) {
    return (
      <ImageSelectIntro
        title={stage.question}
        options={stage.options}
        hideLabels={stage.hideLabels}
        onStart={startGame}
      />
    );
  }

  return (
    <div className="flex h-[calc(100dvh-86px)] w-full flex-col overflow-hidden bg-[#f6f2ec] px-4 pb-4 pt-4 text-[#0b0b0f]">
      <div className="flex shrink-0 flex-col items-center gap-2 text-center">
        <span
          className="inline-flex rounded-full border-[3px] border-[#0b0b0f] bg-[#f7d91f] px-4 py-1 text-[11px] font-extrabold uppercase shadow-[0_3px_0_#0b0b0f]"
          style={{ color: "var(--on-surface)" }}
        >
          Visual Cognition
        </span>
        <h1
          className="font-display max-w-[360px] text-[27px] leading-none"
          style={{ color: "var(--on-surface)" }}
        >
          {stage.question}
        </h1>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 pt-4">
        {stage.options.map((option, index) => {
          const isSelected = selected === option.id;
          const showResult = isSubmitted && isSelected;
          const isOddLast =
            stage.options.length % 2 === 1 && index === stage.options.length - 1;
          // Hidden labels stay hidden after guessing, so retries aren't spoiled
          const showLabel = !stage.hideLabels;
          const sideBySide = isOddLast && showLabel;

          return (
            <motion.button
              key={option.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => handleSelect(option.id)}
              disabled={disabled || isSubmitted}
              aria-label={showLabel ? option.label : `Option ${index + 1}`}
              aria-pressed={isSelected}
              className={`relative min-h-0 overflow-hidden rounded-md border border-[#0b0b0f] text-left shadow-[0_5px_0_rgba(11,11,15,0.16)] transition-all duration-200 ${
                isOddLast ? "col-span-2" : ""
              } ${
                sideBySide
                  ? "grid grid-cols-[44%_minmax(0,1fr)]"
                  : "flex flex-col"
              }`}
              style={{
                backgroundColor:
                  showResult && option.isCorrect
                    ? "var(--secondary-container)"
                    : showResult && !option.isCorrect
                      ? "var(--error-container)"
                      : isSelected
                        ? "#eef6dd"
                        : "var(--surface-container-lowest)",
                boxShadow:
                  showResult && option.isCorrect
                    ? "0 6px 0 #0b0b0f, 0 0 0 4px var(--secondary)"
                    : showResult && !option.isCorrect
                      ? "0 6px 0 #0b0b0f, 0 0 0 4px var(--error)"
                      : isSelected
                        ? "0 6px 0 #0b0b0f, 0 0 0 3px #0b0b0f"
                        : "0 6px 0 #0b0b0f",
              }}
            >
              <div
                className={`flex min-h-0 w-full items-center justify-center overflow-hidden border-[#0b0b0f] ${
                  sideBySide
                    ? "h-full border-r"
                    : showLabel
                      ? "flex-1 border-b"
                      : "flex-1"
                }`}
                style={{ backgroundColor: "var(--surface-container-high)" }}
              >
                {option.image ? (
                  <img
                    src={option.image}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-[48px]">
                    image
                  </span>
                )}
              </div>

              <div
                className={
                  showLabel
                    ? "flex min-h-[58px] items-center justify-between gap-2 px-3 py-2"
                    : "absolute right-2 top-2 flex rounded-full bg-white p-1"
                }
              >
                {showLabel && (
                  <span
                    className="min-w-0 text-[15px] font-extrabold leading-tight"
                    style={{ color: "var(--on-surface)" }}
                  >
                    {option.label}
                  </span>
                )}
                <span
                  className="material-symbols-outlined flex-shrink-0"
                  style={{
                    fontSize: 20,
                    color:
                      showResult && option.isCorrect
                        ? "var(--secondary)"
                        : showResult && !option.isCorrect
                          ? "var(--error)"
                          : isSelected
                            ? "#0b0b0f"
                            : "var(--outline)",
                    fontVariationSettings:
                      showResult || isSelected ? "'FILL' 1" : "'FILL' 0",
                  }}
                >
                  {showResult && option.isCorrect
                    ? "check_circle"
                    : showResult && !option.isCorrect
                      ? "cancel"
                      : isSelected
                        ? "radio_button_checked"
                        : "radio_button_unchecked"}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="mx-auto flex w-full max-w-[366px] shrink-0 gap-2 pt-3 pb-1">
        <button
          type="button"
          onClick={handleCheckGuess}
          disabled={disabled || !selected || isSubmitted}
          className="h-12 flex-1 rounded-full border-[3px] border-[#0b0b0f] bg-[#85cb57] text-[15px] font-extrabold text-[#0b0b0f] shadow-[0_4px_0_#0b0b0f] transition active:translate-y-0.5 active:shadow-[0_2px_0_#0b0b0f] disabled:border-[#cfc8bd] disabled:bg-transparent disabled:text-[#b7afa4] disabled:shadow-none"
        >
          Guess
        </button>
        <HintButton group={hintGroup} onOpen={openHint} disabled={disabled || isSubmitted} />
      </div>
      <HintSheet open={sheet} group={hintGroup} onClose={() => setSheet(false)} />
    </div>
  );
}

function ImageSelectIntro({
  title,
  options,
  hideLabels,
  onStart,
}: {
  title: string;
  options: ImageSelectStage["options"];
  hideLabels?: boolean;
  onStart: () => void;
}) {
  const previewOptions = options.slice(0, 3);

  return (
    <div className="relative flex min-h-[calc(100dvh-86px)] flex-col overflow-hidden bg-[#4aa8ee] px-5 pb-12 pt-8 text-[#0b0b0f]">
      <div
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18px 18px, rgba(255,253,247,0.45) 0 5px, transparent 6px), radial-gradient(circle at 72px 54px, rgba(247,217,31,0.55) 0 7px, transparent 8px)",
          backgroundPosition: "center",
          backgroundSize: "96px 96px",
        }}
      />

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.2, 0.9, 0.2, 1] }}
          className="mb-7 inline-flex rounded-full border-[3px] border-[#0b0b0f] bg-[#f7d91f] px-4 py-1 text-[11px] font-extrabold uppercase shadow-[0_4px_0_#0b0b0f]"
        >
          Visual Cognition
        </motion.div>

        <div className="relative mb-8 h-[230px] w-full max-w-[360px]">
          {previewOptions.map((option, index) => {
            const transforms = [
              "left-1 top-7 rotate-[-7deg]",
              "left-1/2 top-0 z-10 -translate-x-1/2 rotate-[2deg]",
              "right-1 top-12 rotate-[7deg]",
            ];

            return (
              <motion.div
                key={option.id}
                initial={{ opacity: 0, y: 20, scale: 0.86 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  delay: 0.12 + index * 0.09,
                  duration: 0.34,
                  ease: [0.2, 0.9, 0.2, 1],
                }}
                className={`absolute h-[172px] w-[132px] overflow-hidden rounded-md border-[3px] border-[#0b0b0f] bg-[#fffdf7] shadow-[0_7px_0_#0b0b0f] ${transforms[index]}`}
              >
                <div
                  className={`border-[#0b0b0f] bg-[#eadfd1] ${
                    hideLabels ? "h-full" : "h-[118px] border-b-[3px]"
                  }`}
                >
                  {option.image ? (
                    <img
                      src={option.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className="material-symbols-outlined text-[42px]">
                        image
                      </span>
                    </div>
                  )}
                </div>
                {!hideLabels && (
                  <div className="flex h-[51px] items-center px-2">
                    <span className="line-clamp-2 text-[13px] font-extrabold leading-tight">
                      {option.label}
                    </span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.28 }}
          className="mb-10 text-center"
        >
          <h1 className="font-display mx-auto max-w-[360px] text-[30px] leading-none">
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[15px] font-semibold leading-snug text-[#1f2933]">
            Study the pictures, spot the visual clue, and choose the image that
            matches the prompt.
          </p>
        </motion.div>
      </div>

      <motion.button
        type="button"
        onClick={onStart}
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileTap={{ y: 4, boxShadow: "0 2px 0 #0b0b0f" }}
        transition={{ delay: 0.56, duration: 0.3, ease: [0.2, 0.9, 0.2, 1] }}
        className="relative h-14 w-full max-w-[340px] self-center rounded-full border-[3px] border-[#0b0b0f] bg-[#0b0b0f] text-[16px] font-extrabold text-white shadow-[0_6px_0_rgba(11,11,15,0.25)]"
      >
        Play
      </motion.button>
    </div>
  );
}