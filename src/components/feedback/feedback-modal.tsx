"use client";

import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";

type FeedbackModalProps = {
  open: boolean;
  correct: boolean;
  message: string;
  attemptsRemaining: number;
  singlePass?: boolean; // deck result: Continue is the only action
  hint?: string; // optional per-question nudge on a wrong answer
  onContinue: () => void;
  onRetry?: () => void;
  onSkip?: () => void;
};

/* ---------- Copy ---------- */

const RIGHT_TITLES = ["Brilliant!", "Nailed it!", "Spot on!", "Exactly!"];
const WRONG_TITLES = ["Not quite", "Close, but no", "Almost there"];

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

// The title already says right/wrong, so drop "Correct!" / "Incorrect." from the body.
function cleanMessage(msg: string) {
  return msg
    .replace(/^\s*(correct|incorrect|right|wrong)\s*[!.:,\-–—]*\s*/i, "")
    .replace(/^./, (c) => c.toUpperCase());
}

function nudge(attemptsRemaining: number) {
  if (attemptsRemaining <= 0) return "Out of tries. Read the answer above, then keep going.";
  if (attemptsRemaining === 1) return "Last try. Take a second look at the options.";
  return "Look for the most precise match to the question.";
}

export function FeedbackModal({
  open,
  correct,
  message,
  attemptsRemaining,
  singlePass = false,
  hint,
  onContinue,
  onRetry,
  onSkip,
}: FeedbackModalProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);

  const title = useMemo(
    () => (correct ? pick(RIGHT_TITLES) : pick(WRONG_TITLES)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, correct]
  );

  useEffect(() => {
    if (open) primaryRef.current?.focus();
  }, [open]);

  const canRetry = !correct && !singlePass && attemptsRemaining > 0 && !!onRetry;
  const textColor = correct ? "var(--on-secondary-container)" : "var(--on-error-container)";

  // Dark fills so white text always has strong contrast on the pastel sheet.
  const solid = correct
    ? { bg: "#2a4d41", edge: "#16302a" }
    : { bg: "#93000a", edge: "#5c0007" };

  const primaryBtn = {
    backgroundColor: solid.bg,
    color: "#fff",
    boxShadow: `0 4px 0 0 ${solid.edge}`,
  } as const;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop — subtle */}
          <motion.div
            aria-hidden="true"
            className="fixed inset-0 z-40"
            style={{
              backgroundColor: correct ? "rgba(58,103,87,0.05)" : "rgba(186,26,26,0.05)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Sparkles on correct */}
          {correct && (
            <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-40">
              {[
                { top: "15%", left: "10%", icon: "auto_awesome", size: 32, color: "var(--secondary-fixed-dim)", opacity: 0.5 },
                { top: "20%", right: "12%", icon: "flare", size: 22, color: "var(--tertiary-fixed-dim)", opacity: 0.4 },
                { top: "8%", right: "30%", icon: "celebration", size: 28, color: "var(--secondary)", opacity: 0.25 },
              ].map((s, i) => (
                <motion.span
                  key={i}
                  className="material-symbols-outlined absolute"
                  style={{
                    top: s.top,
                    left: "left" in s ? s.left : undefined,
                    right: "right" in s ? s.right : undefined,
                    fontSize: s.size,
                    color: s.color,
                    opacity: s.opacity,
                    fontVariationSettings: "'FILL' 1",
                  }}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: s.opacity, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  {s.icon}
                </motion.span>
              ))}
            </div>
          )}

          {/* Bottom bar */}
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="feedback-title"
            aria-describedby="feedback-message"
            className="fixed bottom-0 left-0 right-0 z-50"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
          >
            <div
              className="px-6 pt-6 flex flex-col gap-4"
              style={{
                paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)",
                backgroundColor: correct ? "var(--secondary-container)" : "var(--error-container)",
                borderTop: correct
                  ? "1px solid color-mix(in srgb, var(--secondary) 20%, transparent)"
                  : "1px solid color-mix(in srgb, var(--error) 20%, transparent)",
              }}
            >
              {/* Feedback row */}
              <div className="flex items-start gap-4">
                <div
                  aria-hidden="true"
                  className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: correct ? "var(--secondary)" : "var(--error)" }}
                >
                  <span
                    className="material-symbols-outlined text-white"
                    style={{ fontSize: 24, fontVariationSettings: "'FILL' 1" }}
                  >
                    {correct ? "check" : "close"}
                  </span>
                </div>
                <div className="flex-1">
                  <p
                    id="feedback-title"
                    role="status"
                    className="text-[16px] font-bold leading-tight"
                    style={{ color: textColor }}
                  >
                    {title}
                  </p>
                  <p
                    id="feedback-message"
                    className="text-sm mt-0.5 leading-snug"
                    style={{ color: textColor }}
                  >
                    {cleanMessage(message)}
                  </p>
                </div>
              </div>

              {/* Hint card on wrong (not for single-pass results) */}
              {!correct && !singlePass && (
                <div
                  className="flex items-start gap-3 p-4 rounded-xl"
                  style={{ backgroundColor: "var(--primary-container)" }}
                >
                  <div
                    aria-hidden="true"
                    className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: "var(--secondary-container)" }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 18, color: "var(--on-secondary-container)" }}
                    >
                      lightbulb
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "#1d1b1a" }}>
                    {hint ?? nudge(attemptsRemaining)}
                  </p>
                </div>
              )}

              {/* Attempts remaining on wrong (not for single-pass results) */}
              {!correct && !singlePass && attemptsRemaining > 0 && (
                <div
                  className="flex items-center gap-2"
                  aria-label={`${attemptsRemaining} ${attemptsRemaining === 1 ? "try" : "tries"} left`}
                >
                  {Array.from({ length: attemptsRemaining }).map((_, i) => (
                    <span
                      key={i}
                      aria-hidden="true"
                      className="material-symbols-outlined"
                      style={{ fontSize: 18, color: "#ba1a1a", fontVariationSettings: "'FILL' 1" }}
                    >
                      favorite
                    </span>
                  ))}
                  <span
                    className="text-[11px] font-bold tracking-widest uppercase"
                    style={{ color: "var(--on-error-container)" }}
                  >
                    {attemptsRemaining} {attemptsRemaining === 1 ? "try" : "tries"} left
                  </span>
                </div>
              )}

              {/* Buttons */}
              {correct || singlePass ? (
                <button
                  ref={primaryRef}
                  onClick={onContinue}
                  className="w-full h-14 rounded-xl text-[16px] font-bold flex items-center justify-center gap-2 transition-all duration-75 active:translate-y-0.5 group"
                  style={primaryBtn}
                >
                  Continue
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined group-hover:translate-x-1 transition-transform"
                    style={{ fontSize: 20 }}
                  >
                    arrow_forward
                  </span>
                </button>
              ) : (
                <div className="flex flex-col gap-3">
                  {canRetry ? (
                    <>
                      <button
                        ref={primaryRef}
                        onClick={onRetry}
                        className="w-full h-14 rounded-xl text-[16px] font-bold flex items-center justify-center gap-2 transition-all duration-75 active:translate-y-0.5"
                        style={primaryBtn}
                      >
                        <span aria-hidden="true" className="material-symbols-outlined" style={{ fontSize: 20 }}>
                          refresh
                        </span>
                        Retry
                      </button>
                      <button
                        onClick={onSkip ?? onContinue}
                        className="w-full h-12 rounded-xl text-[13px] font-bold flex items-center justify-center transition-all duration-75 active:translate-y-0.5"
                        style={{
                          color: "var(--on-error-container)",
                          border: "2px solid var(--on-error-container)",
                          backgroundColor: "rgba(255,255,255,0.5)",
                        }}
                      >
                        Skip
                      </button>
                    </>
                  ) : (
                    <button
                      ref={primaryRef}
                      onClick={onContinue}
                      className="w-full h-14 rounded-xl text-[16px] font-bold flex items-center justify-center gap-2 transition-all duration-75 active:translate-y-0.5 group"
                      style={primaryBtn}
                    >
                      Continue
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined group-hover:translate-x-1 transition-transform"
                        style={{ fontSize: 20 }}
                      >
                        arrow_forward
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}