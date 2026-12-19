"use client";

import Link from "@/components/ui/slow-link";
import { useEffect } from "react";
import { EditionHero } from "@/components/edition-intro/edition-hero";
import StrikeLink from "@/components/matchbox/strike-link";
import type { LibraryEdition } from "@/components/matchbox/library-view";

type Action = { href: string; label: string; variant: "strike" | "white" };

/**
 * Same rules the routes enforce:
 * - Featured edition is normal play (today's, or the latest live one).
 * - Every other edition is replay, premium only.
 * Variants mirror the map page: StrikeLink for start/continue/play,
 * "go white-bg" for secondary actions.
 */
function actionsFor(e: LibraryEdition, premium: boolean): Action[] {
  const allDone = e.games > 0 && e.completedCount >= e.games;
  const started = e.completedCount > 0;
  const summary: Action = { href: `/summary?edition=${e.id}`, label: "SUMMARY", variant: "white" };
  const replay: Action = { href: `/replay/${e.id}`, label: "REPLAY", variant: "white" };

  if (e.isFeatured) {
    if (!allDone) return [{ href: "/map", label: started ? "CONTINUE" : "START", variant: "strike" }];
    return premium ? [summary, replay] : [summary];
  }

  if (!premium) return [{ href: "/pricing", label: "GO PREMIUM", variant: "strike" }];
  if (!started) return [{ href: `/replay/${e.id}`, label: "PLAY", variant: "strike" }];
  return [
    summary,
    { ...replay, label: allDone ? "REPLAY" : "PLAY", variant: allDone ? "white" : "strike" },
  ];
}


export function LibraryEditionPopup({
  edition,
  isPremium,
  onClose,
}: {
  edition: LibraryEdition | null;
  isPremium: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!edition) return;
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [edition, onClose]);

  if (!edition) return null;

  const total = edition.games;
  const done = Math.min(edition.completedCount, total);
  const allDone = total > 0 && done === total;
  const actions = actionsFor(edition, isPremium);

  return (
    <div className="library-popup-scrim" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={edition.title}
        className="mb mb-root map-hub library-popup-sheet"
        onClick={(ev) => ev.stopPropagation()}
      >
        <button
          type="button"
          className="library-popup-close"
          aria-label="Close"
          onClick={onClose}
        >
          <span className="material-symbols-outlined" aria-hidden="true">close</span>
        </button>

        <EditionHero
          edition={{
            title: edition.title,
            description: edition.description,
            category: edition.category,
            order: edition.order,
            weekLabel: edition.weekLabel,
            publishedAt: edition.publishedAt,
          }}
          title={edition.title}
          gamesDone={done}
          gamesTotal={total}
          done={allDone}
        />

        <div
          className="library-popup-actions"
          style={{ gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}
        >
          {actions.map((a) =>
            a.variant === "strike" ? (
              <StrikeLink key={a.label} href={a.href}>{a.label}</StrikeLink>
            ) : (
              <Link key={a.label} href={a.href} className="go white-bg">{a.label}</Link>
            ),
          )}
        </div>
      </div>
    </div>
  );
}