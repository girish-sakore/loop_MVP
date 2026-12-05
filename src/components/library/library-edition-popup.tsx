"use client";

import Link from "next/link";
import { useEffect } from "react";
import { EditionHero } from "@/components/edition-intro/edition-hero";

export type LibraryEditionRow = {
  id: string;
  title: string;
  description: string;
  category: string | null;
  weekLabel: string;
  /** Edition number, oldest = 1 */
  no: number;
  /** Total playable nodes in the edition */
  gameCount: number;
  completedCount: number;
  /** True when the edition's IST date is today */
  isToday: boolean;
};

type Action = { href: string; label: string };

function actionsFor(e: LibraryEditionRow, premium: boolean, allDone: boolean, started: boolean): Action[] {
  if (e.isToday) {
    if (!allDone) return [{ href: "/map", label: started ? "CONTINUE" : "START" }];
    const actions: Action[] = [{ href: `/summary?edition=${e.id}`, label: "SUMMARY" }];
    if (premium) actions.push({ href: `/replay/${e.id}`, label: "REPLAY" });
    return actions;
  }

  if (!premium) return [{ href: "/pricing", label: "GO PREMIUM" }];
  if (!started) return [{ href: `/replay/${e.id}`, label: "PLAY" }];
  return [
    { href: `/summary?edition=${e.id}`, label: "SUMMARY" },
    { href: `/replay/${e.id}`, label: allDone ? "REPLAY" : "PLAY" },
  ];
}

const scrim: React.CSSProperties = {
  position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 50,
  display: "flex", alignItems: "flex-end", justifyContent: "center",
};
const sheet: React.CSSProperties = {
  width: "100%", maxWidth: 480, background: "var(--mb-paper, #fff)", padding: 16,
  borderRadius: "16px 16px 0 0", display: "grid", gap: 12,
};

export function LibraryEditionPopup({
  edition,
  isPremium,
  onClose,
}: {
  edition: LibraryEditionRow | null;
  isPremium: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!edition) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [edition, onClose]);

  if (!edition) return null;

  const total = edition.gameCount;
  const done = Math.min(edition.completedCount, total);
  const allDone = total > 0 && done === total;
  const started = done > 0;
  const actions = actionsFor(edition, isPremium, allDone, started);

  return (
    <div style={scrim} role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={edition.title} style={sheet}>
        <EditionHero
          edition={{
            title: edition.title,
            description: edition.description,
            category: edition.category,
            order: edition.no,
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
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}