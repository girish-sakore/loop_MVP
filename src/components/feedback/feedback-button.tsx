"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "@/features/feedback/feedback.module.css";
import {
  FEEDBACK_TAG_IDS,
  FEEDBACK_TAG_LABELS,
  type FeedbackTag,
} from "@/features/feedback/constants";
import "../../app/matchbox.css";

export type FeedbackValues = {
  rating: number;
  difficulty: "TOO_EASY" | "JUST_RIGHT" | "TOO_HARD";
  learned: "YES" | "A_LITTLE" | "NO";
  wantMore: "YES" | "MAYBE" | "NO";
  hasWrongAnswer: boolean;
  tags: FeedbackTag[];
  comment: string;
  details: string;
};

type Draft = Partial<FeedbackValues>;

const DIFFICULTY = [
  { value: "TOO_EASY", label: "Too easy" },
  { value: "JUST_RIGHT", label: "Just right" },
  { value: "TOO_HARD", label: "Too hard" },
] as const;

const LEARNED = [
  { value: "YES", label: "Yes" },
  { value: "A_LITTLE", label: "A little" },
  { value: "NO", label: "No" },
] as const;

const WANT_MORE = [
  { value: "YES", label: "Yes" },
  { value: "MAYBE", label: "Maybe" },
  { value: "NO", label: "No" },
] as const;

const WRONG = [
  { value: false, label: "No" },
  { value: true, label: "Yes" },
] as const;

const RATING = [1, 2, 3, 4, 5] as const;

function Options<T extends string | number | boolean>({
  value,
  options,
  onChange,
  pillClass,
  label,
}: {
  value: T | undefined;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  pillClass?: string;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={styles.options}>
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={`${styles.pill} ${pillClass ?? ""} ${selected ? styles.pillOn : ""}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Question({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.question}>
      <span className={styles.questionLabel}>{label}</span>
      {children}
    </div>
  );
}

export function FeedbackButton({
  editionId,
  nodeId,
  initial,
}: {
  editionId: string;
  nodeId: string;
  initial: FeedbackValues | null;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [sent, setSent] = useState(initial !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [v, setV] = useState<Draft>(
    initial ?? { tags: [], comment: "", details: "" },
  );

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const ready =
    v.rating !== undefined &&
    v.difficulty !== undefined &&
    v.learned !== undefined &&
    v.wantMore !== undefined &&
    v.hasWrongAnswer !== undefined;

  const showDetails = v.hasWrongAnswer === true || v.tags?.includes("something_broke");

  function toggleTag(tag: FeedbackTag) {
    setV((prev) => {
      const current = prev.tags ?? [];
      return {
        ...prev,
        tags: current.includes(tag)
          ? current.filter((t) => t !== tag)
          : [...current, tag],
      };
    });
  }

  async function submit() {
    if (!ready || saving) return;
    setSaving(true);
    setError(false);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ editionId, nodeId, ...v }),
      });
      if (!res.ok) throw new Error("save failed");
      setSent(true);
      setOpen(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  const sheet = (
    <div className={styles.root}>
      <div className={styles.scrim} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
        <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="feedback-title">
          <h2 id="feedback-title" className={styles.title}>Help us make Loop better</h2>
          <p className={styles.intro}>
            Your feedback is anonymous. Your name and email are never attached to it. Honest answers
            help us most, including criticism. Many features are free while we test, so please answer
            as you would for a paid product. It takes about 30 seconds.
          </p>

          <Question label="Did you learn something new?">
            <Options
              label="Did you learn something new?"
              value={v.learned}
              options={LEARNED}
              onChange={(learned) => setV({ ...v, learned })}
            />
          </Question>

          <Question label="Were any answers wrong or debatable?">
            <Options
              label="Were any answers wrong or debatable?"
              value={v.hasWrongAnswer}
              options={WRONG}
              onChange={(hasWrongAnswer) => setV({ ...v, hasWrongAnswer })}
            />
          </Question>

          <Question label="How was the difficulty?">
            <Options
              label="How was the difficulty?"
              value={v.difficulty}
              options={DIFFICULTY}
              onChange={(difficulty) => setV({ ...v, difficulty })}
            />
          </Question>

          <Question label="Would you like more editions like this?">
            <Options
              label="Would you like more editions like this?"
              value={v.wantMore}
              options={WANT_MORE}
              onChange={(wantMore) => setV({ ...v, wantMore })}
            />
          </Question>

          <Question label="Overall content quality">
            <Options
              label="Overall content quality"
              value={v.rating}
              options={RATING.map((n) => ({ value: n, label: String(n) }))}
              pillClass={styles.rating}
              onChange={(rating) => setV({ ...v, rating })}
            />
          </Question>

          <Question label="What stood out?">
            <div className={styles.options}>
              {FEEDBACK_TAG_IDS.map((tag) => {
                const on = v.tags?.includes(tag) ?? false;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleTag(tag)}
                    className={`${styles.pill} ${on ? styles.pillOn : ""}`}
                  >
                    {FEEDBACK_TAG_LABELS[tag]}
                  </button>
                );
              })}
            </div>
          </Question>

          <Question label="Which question or fact stood out, good or bad?">
            <textarea
              className={styles.field}
              maxLength={500}
              rows={3}
              value={v.comment ?? ""}
              onChange={(e) => setV({ ...v, comment: e.target.value })}
            />
          </Question>

          {showDetails && (
            <Question label="Tell us more">
              <textarea
                className={styles.field}
                maxLength={1000}
                rows={3}
                placeholder="Which answer, and what was wrong?"
                value={v.details ?? ""}
                onChange={(e) => setV({ ...v, details: e.target.value })}
              />
            </Question>
          )}

          {error && <p className={styles.error}>Something went wrong. Please try again.</p>}

          <button
            type="button"
            className="feedback-form-btn go"
            disabled={!ready || saving}
            onClick={submit}
          >
            {saving ? "Sending..." : "Send feedback"}
          </button>
          <button type="button" className={styles.later} onClick={() => setOpen(false)}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="share">
        <button type="button" className="share-btn" onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          {sent ? "Feedback sent ✓" : "Share feedback"}
        </button>
      </div>

      {open && mounted && createPortal(sheet, document.body)}
    </>
  );
}