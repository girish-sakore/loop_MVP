"use client";

import Link from "next/link";
import { useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { EditionHero } from "@/components/edition-intro/edition-hero";
import type { LibraryEdition } from "@/components/matchbox/library-view";

type Action = { href: string; label: string };

/**
 * Same rules the routes enforce:
 * - Featured edition is normal play (today's, or the latest live one).
 * - Every other edition is replay, premium only.
 */
function actionsFor(e: LibraryEdition, premium: boolean): Action[] {
  const allDone = e.games > 0 && e.completedCount >= e.games;
  const started = e.completedCount > 0;
  const summary: Action = { href: `/summary?edition=${e.id}`, label: "SUMMARY" };
  const replay: Action = { href: `/replay/${e.id}`, label: "REPLAY" };

  if (e.isFeatured) {
    if (!allDone) return [{ href: "/map", label: started ? "CONTINUE" : "START" }];
    return premium ? [summary, replay] : [summary];
  }

  if (!premium) return [{ href: "/pricing", label: "GO PREMIUM" }];
  if (!started) return [{ href: `/replay/${e.id}`, label: "PLAY" }];
  return [summary, { ...replay, label: allDone ? "REPLAY" : "PLAY" }];
}

// Portal target sits above the bottom nav and every page layer.
const scrim: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(0, 0, 0, 0.55)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  // Explicit opacity reset so no inherited value can fade the popup.
  opacity: 1,
};

const sheet: CSSProperties = {
  width: "100%",
  maxWidth: 480,
  padding: 16,
  borderRadius: "16px 16px 0 0",
  display: "grid",
  gap: 12,
  background: "var(--mb-cream, #f4ecd8)",
  opacity: 1,
  isolation: "isolate",
};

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
    // Stop the page behind from scrolling while the popup is open.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [edition, onClose]);

  if (!edition || typeof document === "undefined") return null;

  const total = edition.games;
  const done = Math.min(edition.completedCount, total);
  const allDone = total > 0 && done === total;
  const actions = actionsFor(edition, isPremium);

  return createPortal(
    <div style={scrim} role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={edition.title}
        style={sheet}
        onClick={(ev) => ev.stopPropagation()}
      >
        <EditionHero
          edition={{
            title: edition.title,
            description: edition.description,
            category: edition.category,
            order: edition.order,
            weekLabel: edition.weekLabel,
          }}
          gamesDone={done}
          gamesTotal={total}
          done={allDone}
        />
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}>
          {actions.map((a, i) => (
            <Link key={a.label} href={a.href} className={i === 0 ? "go" : "go white-bg"}>
              {a.label}
            </Link>
          ))}
        </div>
        <button type="button" className="go white-bg" onClick={onClose}>CLOSE</button>
      </div>
    </div>,
    document.body,
  );
}