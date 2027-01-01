"use client";
import type { ReactNode } from "react";
import { typeStyle } from "@/lib/matchbox/type-style";

interface SummaryHeroProps {
  editionTitle: string;
  totalStages: number;
  score: number;
  correctAnswers: number;
  totalAnswers: number;
  category: string;
  label?: string; /** Chip text. Defaults to "Completed". Replay passes "Replay Summary". */
  /** Optional action rendered at the bottom of the card, e.g. the feedback button. */
  footer?: ReactNode;
}

export function SummaryHero({
  editionTitle,
  totalStages,
  score,
  correctAnswers,
  totalAnswers,
  category,
  label,
  footer,
}: SummaryHeroProps) {
  const accuracy =
    totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;

  const headline =
    accuracy >= 90 ? "Outstanding!" : accuracy >= 70 ? "Nicely done." : "Good effort.";
  const subline =
    accuracy >= 90
      ? "You really know your stuff."
      : accuracy >= 70
        ? "You know your stuff."
        : "Every run makes you sharper.";

  return (
    <div className="stage">
      <section className="card" aria-label="Session result" style={typeStyle(category)}>
        <div className="top">
          <span className="chip">{label ?? "Completed"}</span>
          <p className="game">
            <span className="font-bold">{editionTitle}</span>
          </p>
          <h1 className="head">{headline}</h1>
          <p className="sub">{subline}</p>
        </div>

        <dl className="stats">
          <div>
            <dd>{score}</dd>
            <dt>score</dt>
          </div>
          <div>
            <dd>{accuracy}%</dd>
            <dt>accuracy</dt>
          </div>
          <div>
            <dd>
              {correctAnswers}/{totalStages}
            </dd>
            <dt>correct</dt>
          </div>
        </dl>

        {footer}
      </section>
    </div>
  );
}