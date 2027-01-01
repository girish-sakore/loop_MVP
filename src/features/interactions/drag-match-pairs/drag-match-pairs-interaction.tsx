"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ImageViewer } from "@/components/ui/ImageViewer";
import { matchPairQuestionId, stageQuestions } from "@/features/gameplay/scoring";
import type { DragMatchPairsStage, MatchPair } from "@/types/gameplay";

type Flags = Record<string, true>;
type Status = "idle" | "wrong" | "correct";
type NoticeTone = "info" | "good" | "bad";

type Props = {
  stage: DragMatchPairsStage;
  onAnswer: (payload: {
    correct: boolean;
    feedback: string;
    singlePass?: boolean;
    allowSkip?: boolean;
    results?: Array<{ questionId: string; isCorrect: boolean; points: number }>;
  }) => void;
  disabled?: boolean;
  retryCount?: number;
  attemptsRemaining?: number;
  showIntro?: boolean;
  onIntroComplete?: () => void;
};

/* ---------- helpers ---------- */

function shuffle<T>(items: readonly T[]) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A shuffle where no item stays at its original index. */
function derange<T>(items: readonly T[]) {
  if (items.length < 2) return [...items];
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = shuffle(items);
    if (candidate.every((item, i) => item !== items[i])) return candidate;
  }
  return items.map((_, i) => items[(i + 1) % items.length]);
}

function answerLabel(pair: MatchPair) {
  return pair.answer.caption ?? pair.answer.text ?? pair.answer.imageAlt ?? pair.id;
}

function rowTone(status: Status) {
  if (status === "correct") return "bg-[#d9f2c4]";
  if (status === "wrong") return "bg-[#ffd6d2]";
  return "bg-[#fffdf7]";
}

function cardBorder(status: Status) {
  if (status === "correct") return "border-[#4c9a1f]";
  if (status === "wrong") return "border-[#d33a2c]";
  return "border-[#0b0b0f]";
}

/* ---------- icons ---------- */

function GripIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 18" aria-hidden="true" className={className} fill="currentColor">
      {[3, 9].flatMap((x) => [3, 9, 15].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
    </svg>
  );
}

function SwapIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </svg>
  );
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function CrossIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function LockIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V8a3 3 0 0 0-6 0v2Z" />
    </svg>
  );
}

/* ---------- answer card face (white card with a large image) ---------- */

function AnswerFace({
  pair,
  status = "idle",
  fill = true,
  showGrip = false,
  onZoom,
}: {
  pair: MatchPair;
  status?: Status;
  fill?: boolean;
  showGrip?: boolean;
  onZoom?: () => void;
}) {
  const { answer } = pair;
  const hasVisual = Boolean(answer.image || answer.emoji || answer.background);

  return (
    <div
      className={`relative flex w-full select-none flex-col gap-1.5 overflow-hidden rounded-[12px] border-2 border-b-4 bg-[#fffdf7] p-1.5 ${fill ? "h-full" : ""} ${cardBorder(status)}`}
    >
      {answer.image ? (

        <img src={answer.image} alt="" draggable={false} className="pointer-events-none h-[120px] w-full flex-none rounded-lg object-cover" />
      ) : answer.emoji || answer.background ? (
        <div
          className="pointer-events-none flex h-[120px] w-full flex-none items-center justify-center overflow-hidden rounded-lg bg-[#f6f2ec]"
          style={answer.background ? { background: answer.background } : undefined}
        >
          {answer.emoji ? <span aria-hidden="true" className="text-5xl leading-none">{answer.emoji}</span> : null}
        </div>
      ) : null}
      <span className={`block w-full px-0.5 font-extrabold leading-[1.15] ${hasVisual ? "line-clamp-3 text-[11.5px]" : "line-clamp-6 py-1 text-[13px]"}`}>
        {answerLabel(pair)}
      </span>

      {onZoom ? (
        <button
          type="button"
          aria-label="View full size image"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onZoom();
          }}
          className="absolute left-2.5 top-2.5 z-10 flex h-7 w-7 touch-manipulation items-center justify-center rounded-full bg-[#0b0b0f]/80 text-[#fffdf7] active:bg-[#0b0b0f]"
        >
          <span className="material-symbols-outlined text-[16px]">open_in_full</span>
        </button>
      ) : null}

      {showGrip ? (
        <span className="pointer-events-none absolute right-2.5 top-2.5 flex h-6 w-5 items-center justify-center rounded-md bg-[#0b0b0f]/80 text-[#fffdf7]">
          <GripIcon className="h-3.5 w-2.5" />
        </span>
      ) : null}
      {status === "correct" ? (
        <span className="pointer-events-none absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#4c9a1f] text-white">
          <LockIcon className="h-3 w-3" />
        </span>
      ) : null}
      {status === "wrong" ? (
        <span className="pointer-events-none absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#d33a2c] text-white">
          <CrossIcon className="h-3 w-3" />
        </span>
      ) : null}
    </div>
  );
}

/* ---------- answer slot (draggable + droppable + tappable) ---------- */

function AnswerSlot({
  clueId,
  pair,
  status,
  disabled,
  dragging,
  selected,
  onTap,
}: {
  clueId: string;
  pair: MatchPair;
  status: Status;
  disabled: boolean;
  dragging: boolean;
  selected: boolean;
  onTap: () => void;
}) {
  const locked = disabled || status === "correct";
  const id = `slot:${clueId}`;
  const drag = useDraggable({ id, disabled: locked });
  const drop = useDroppable({ id, disabled: locked });
  const isTarget = dragging && !locked && !drag.isDragging;
  const over = drop.isOver && !drag.isDragging;

  const [zoomed, setZoomed] = useState(false);
  const zoomSrc = pair.answer.image;

  return (
    <>
      <div
        ref={(node) => {
          drag.setNodeRef(node);
          drop.setNodeRef(node);
        }}
        {...(locked ? {} : drag.listeners)}
        {...(locked ? {} : drag.attributes)}
        onClick={locked ? undefined : onTap}
        aria-label={`Answer: ${answerLabel(pair)}`}
        aria-pressed={locked ? undefined : selected}
        className={[
          "relative h-full min-w-0 rounded-[12px] transition-transform duration-150",
          locked ? "" : "cursor-grab touch-manipulation active:cursor-grabbing",
          drag.isDragging ? "opacity-30" : "",
          status === "wrong" && !dragging ? "dmp-shake" : "",
          selected ? "outline outline-4 outline-offset-2 outline-[#f2b705]" : "",
          isTarget && !over && !selected ? "outline-dashed outline-2 outline-offset-2 outline-[#85cb57]" : "",
          over ? "scale-[1.03] outline outline-4 outline-offset-2 outline-[#f2b705]" : "",
        ].join(" ")}
      >
        <AnswerFace
          pair={pair}
          status={status}
          showGrip={!locked && status !== "wrong"}
          onZoom={zoomSrc ? () => setZoomed(true) : undefined}
        />
        {over ? (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[12px] bg-[#f2b705]/85 text-[#0b0b0f]">
            <span className="flex items-center gap-1.5 text-[13px] font-extrabold">
              <SwapIcon className="h-5 w-5" /> Swap
            </span>
          </span>
        ) : null}
      </div>

      {zoomed && zoomSrc
        ? createPortal(
          <ImageViewer src={zoomSrc} alt={answerLabel(pair)} onClose={() => setZoomed(false)} />,
          document.body,
        )
        : null}
    </>
  );
}

/* ---------- one row: clue + answer in a single card ---------- */

function PairRow({
  clue,
  index,
  status,
  children,
}: {
  clue: MatchPair;
  index: number;
  status: Status;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative grid h-full min-w-0 grid-cols-[1fr_46%] overflow-hidden transition-colors ${index > 0 ? "border-t-2 border-[#0b0b0f]" : ""} ${rowTone(status)}`}
    >
      <div className="relative z-10 flex min-w-0 items-center p-2.5">
        <p className="text-[14px] font-bold leading-snug">{clue.clue}</p>
      </div>
      <div className="relative z-10 min-w-0 border-l-2 border-[#0b0b0f] p-2.5">{children}</div>
    </div>
  );
}

/* ---------- header bits ---------- */

function ProgressSegments({ done, total }: { done: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={`${done} of ${total} matched`}
      className="mx-auto flex w-full max-w-[300px] gap-1"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 flex-1 rounded-full border-2 border-[#0b0b0f] transition-colors duration-300 ${i < done ? "bg-[#85cb57]" : "bg-[#fffdf7]"}`}
        />
      ))}
    </div>
  );
}

function AttemptPips({ left, max }: { left: number; max: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`${left} of ${max} attempts left`}>
      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#746a5c]">Attempts</span>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`h-3 w-3 rounded-full border-2 border-[#0b0b0f] transition-colors ${i < left ? "bg-[#ff6b6b]" : "bg-transparent opacity-40"}`} />
      ))}
    </span>
  );
}

/* ---------- intro ---------- */

/** One demo row. The shapes are made up, so no real answer is given away. */
function DemoRow({ want, has, move }: { want: string; has: string; move: "down" | "up" }) {
  return (
    <div className="dmp-demo-row grid h-[76px] grid-cols-[1fr_46%]">
      <div className="flex items-center gap-3 px-3">
        <span className="text-2xl leading-none">{want}</span>
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="h-2 w-full rounded-full bg-[#0b0b0f]/20" />
          <span className="h-2 w-2/3 rounded-full bg-[#0b0b0f]/20" />
        </span>
      </div>
      <div className="border-l-2 border-[#0b0b0f] p-2">
        <div className={`dmp-demo-${move} relative z-10 flex h-full items-center justify-center rounded-[10px] border-2 border-b-4 border-[#0b0b0f] bg-[#fffdf7]`}>
          <span className="text-2xl leading-none">{has}</span>
          <GripIcon className="absolute right-2 top-2 h-3 w-2 text-[#746a5c]" />
        </div>
      </div>
    </div>
  );
}

function Intro({ stage, onStart, disabled }: { stage: DragMatchPairsStage; onStart: () => void; disabled?: boolean }) {
  const attempts = Math.max(1, stage.attemptsAllowed);
  const steps = [
    "Every clue starts with the wrong photo.",
    "Drag one photo onto another to swap them. You can also tap one, then the other.",
    `Check your answers. Correct matches lock in. You have ${attempts} ${attempts === 1 ? "attempt" : "attempts"}.`,
  ];

  return (
    <div className="flex min-h-[calc(100dvh-86px)] flex-col bg-[#f6f2ec] px-5 pb-8 pt-6 text-[#0b0b0f]">
      <style>{`
        @keyframes dmp-down { 0%,25% { transform: translate(0,0) } 35% { transform: translate(-10px,38px) scale(1.05) } 45%,90% { transform: translate(0,76px) } 100% { transform: translate(0,0) } }
        @keyframes dmp-up { 0%,25% { transform: translate(0,0) } 35% { transform: translate(10px,-38px) } 45%,90% { transform: translate(0,-76px) } 100% { transform: translate(0,0) } }
        @keyframes dmp-lock { 0%,52% { background-color: #fffdf7 } 60%,90% { background-color: #d9f2c4 } 100% { background-color: #fffdf7 } }
        .dmp-demo-down { animation: dmp-down 4s ease-in-out infinite; }
        .dmp-demo-up { animation: dmp-up 4s ease-in-out infinite; }
        .dmp-demo-row { animation: dmp-lock 4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .dmp-demo-down, .dmp-demo-up, .dmp-demo-row { animation: none; } }
      `}</style>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="mb-2 text-[13px] font-extrabold text-[#5fa43a]">{stage.introLabel ?? "Swap to match"}</p>
        <h1 className="font-display text-[32px] leading-none">{stage.question}</h1>
        <p className="mx-auto mt-3 max-w-[340px] text-[15px] font-semibold leading-snug text-[#343238]">{stage.prompt}</p>

        <div aria-hidden="true" className="mt-6 w-full max-w-[300px] divide-y-2 divide-[#0b0b0f] overflow-hidden rounded-[16px] border-2 border-b-4 border-[#0b0b0f] bg-[#fffdf7] text-left">
          <DemoRow want="●" has="▲" move="down" />
          <DemoRow want="▲" has="●" move="up" />
        </div>

        <ol className="mt-6 w-full max-w-[340px] space-y-2.5 text-left">
          {steps.map((step, i) => (
            <li key={step} className="flex items-start gap-3 text-[14px] font-semibold leading-snug">
              <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border-2 border-[#0b0b0f] bg-[#fffdf7] text-[12px] font-extrabold">{i + 1}</span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <button
        type="button"
        onClick={onStart}
        disabled={disabled}
        className="mt-6 h-14 w-full max-w-[340px] self-center rounded-full border-[3px] border-[#0b0b0f] bg-[#85cb57] text-[16px] font-extrabold text-[#0b0b0f] shadow-[0_4px_0_#0b0b0f] transition active:translate-y-1 active:shadow-[0_1px_0_#0b0b0f] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Start matching
      </button>
    </div>
  );
}

/* ---------- main ---------- */

export function DragMatchPairsInteraction({ stage, onAnswer, disabled = false, showIntro = true, onIntroComplete }: Props) {
  const pairsById = useMemo(() => new Map(stage.pairs.map((p) => [p.id, p])), [stage.pairs]);

  // Rows are shuffled once per mount. Each row starts holding a wrong answer.
  const [initial] = useState(() => {
    const order = shuffle(stage.pairs.map((p) => p.id));
    const answers = derange(order);
    return {
      order,
      arrangement: Object.fromEntries(order.map((clueId, i) => [clueId, answers[i]])) as Record<string, string>,
    };
  });
  const clueOrder = initial.order;
  const maxAttempts = Math.max(1, stage.attemptsAllowed);

  const [arrangement, setArrangement] = useState<Record<string, string>>(initial.arrangement); // clueId -> answerId
  const [confirmed, setConfirmed] = useState<Flags>({});
  const [wrong, setWrong] = useState<Flags>({});
  const [attemptsLeft, setAttemptsLeft] = useState(maxAttempts);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null); // clueId whose photo is tapped
  const [notice, setNotice] = useState<{ text: string; tone: NoticeTone } | null>(null);
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  const finished = useRef(false);
  const justDragged = useRef(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
  );

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const total = stage.pairs.length;
  const confirmedCount = Object.keys(confirmed).length;
  const pending = clueOrder.filter((id) => !confirmed[id] && !wrong[id]);
  const activePair = activeId ? pairsById.get(activeId) : undefined;

  function swap(from: string, to: string) {
    if (from === to || confirmed[from] || confirmed[to]) return;
    setArrangement((prev) => ({ ...prev, [from]: prev[to], [to]: prev[from] }));
    setWrong((prev) => {
      const next = { ...prev };
      delete next[from];
      delete next[to];
      return next;
    });
    setSelected(null);
    setNotice(null);
  }

  function tap(clueId: string) {
    if (disabled || busy || justDragged.current || confirmed[clueId]) return;
    if (!selected) return setSelected(clueId);
    if (selected === clueId) return setSelected(null);
    swap(selected, clueId);
  }

  function handleDragStart(event: DragStartEvent) {
    if (disabled || busy) return;
    const from = String(event.active.id).replace("slot:", "");
    setSelected(null);
    setActiveId(arrangement[from] ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    // A drag can be followed by a stray click; ignore it briefly.
    justDragged.current = true;
    timers.current.push(window.setTimeout(() => { justDragged.current = false; }, 80));
    if (disabled || busy || !event.over) return;

    swap(String(event.active.id).replace("slot:", ""), String(event.over.id).replace("slot:", ""));
  }

  function finish(finalConfirmed: Flags) {
    if (finished.current) return;
    finished.current = true;
    const points = new Map(stageQuestions(stage).map((q) => [q.id, q.points]));
    const results = stage.pairs.map((pair) => {
      const questionId = matchPairQuestionId(stage.id, pair.id);
      const isCorrect = Boolean(finalConfirmed[pair.id]);
      return { questionId, isCorrect, points: isCorrect ? points.get(questionId) ?? 0 : 0 };
    });
    const right = results.filter((r) => r.isCorrect).length;
    onAnswer({
      // Always true so the shell advances. The real outcome is in `results`.
      correct: true,
      feedback: right === total ? stage.feedback.correct : `You matched ${right} of ${total}. ${stage.feedback.incorrect}`,
      results,
    });
  }

  function check() {
    if (disabled || busy || pending.length === 0) return;
    const nextConfirmed = { ...confirmed };
    const nextWrong = { ...wrong };
    let right = 0;
    let off = 0;

    for (const clueId of pending) {
      if (arrangement[clueId] === clueId) {
        nextConfirmed[clueId] = true;
        right += 1;
      } else {
        nextWrong[clueId] = true;
        off += 1;
      }
    }

    const left = off > 0 ? attemptsLeft - 1 : attemptsLeft;
    const solved = Object.keys(nextConfirmed).length === total;

    setConfirmed(nextConfirmed);
    setWrong(nextWrong);
    setAttemptsLeft(left);
    setSelected(null);

    if (solved || left <= 0) {
      setNotice(solved ? { text: "All matched!", tone: "good" } : { text: "Out of attempts.", tone: "bad" });
      setBusy(true);
      timers.current.push(window.setTimeout(() => finish(nextConfirmed), solved ? 600 : 1200));
      return;
    }
    setNotice(
      off === 0
        ? { text: `${right} locked in.`, tone: "good" }
        : { text: `${right} locked in, ${off} to fix. Swap the photos, then check again.`, tone: "bad" },
    );
  }

  if (showIntro) {
    return <Intro stage={stage} disabled={disabled} onStart={() => { if (!disabled) onIntroComplete?.(); }} />;
  }

  const noticeTone =
    notice?.tone === "good"
      ? "border-[#4c9a1f] bg-[#d9f2c4] text-[#2f6a10]"
      : notice?.tone === "bad"
        ? "border-[#d33a2c] bg-[#ffd6d2] text-[#8f2218]"
        : "border-transparent text-[#343238]";

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <style>{`
        @keyframes dmp-shake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-5px) } 40% { transform: translateX(5px) } 60% { transform: translateX(-3px) } 80% { transform: translateX(3px) } }
        .dmp-shake { animation: dmp-shake 0.45s ease-in-out; }
        @media (prefers-reduced-motion: reduce) { .dmp-shake { animation: none; } }
      `}</style>

      <div className="flex h-[calc(100dvh-86px)] flex-col overflow-hidden bg-[#f6f2ec] px-3 pb-3 pt-3 text-[#0b0b0f]">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
          <header className="mb-2.5 text-center">
            <p className="text-xs font-semibold text-[#746a5c]">{stage.eyebrow ?? "Today’s Puzzle"}</p>
            <h1 className="mt-0.5 font-serif text-[24px] font-bold leading-none tracking-tight">{stage.title ?? stage.mapTitle}</h1>
            <div className="mt-2.5 space-y-2">
              <ProgressSegments done={confirmedCount} total={total} />
              <div className="flex items-center justify-center gap-3 text-[12px] font-bold text-[#746a5c]">
                <span>{confirmedCount} of {total} matched</span>
                <span aria-hidden="true">·</span>
                <AttemptPips left={attemptsLeft} max={maxAttempts} />
              </div>
            </div>
          </header>

          {/* every row is as tall as the tallest one */}
          <div
            className="grid auto-rows-fr overflow-hidden rounded-[16px] border-2 border-b-4 border-[#0b0b0f] bg-[#fffdf7]"
            aria-label="Clues and photos"
          >
            {clueOrder.map((clueId, index) => {
              const cluePair = pairsById.get(clueId);
              const answerPair = pairsById.get(arrangement[clueId]);
              if (!cluePair || !answerPair) return null;
              const status: Status = confirmed[clueId] ? "correct" : wrong[clueId] ? "wrong" : "idle";
              return (
                <PairRow key={clueId} clue={cluePair} index={index} status={status}>
                  <AnswerSlot
                    clueId={clueId}
                    pair={answerPair}
                    status={status}
                    disabled={disabled || busy}
                    dragging={Boolean(activeId)}
                    selected={selected === clueId}
                    onTap={() => tap(clueId)}
                  />
                </PairRow>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 pt-2">
          <div className="mb-1.5 flex min-h-7 justify-center" aria-live="polite">
            {notice ? (
              <p className={`flex max-w-full items-center rounded-full border-2 px-3 text-center text-[12px] font-extrabold ${noticeTone}`}>
                {notice.text}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={check}
            disabled={disabled || busy || pending.length === 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-[3px] border-[#0b0b0f] bg-[#85cb57] text-[15px] font-extrabold text-[#0b0b0f] shadow-[0_4px_0_#0b0b0f] transition active:translate-y-0.5 active:shadow-[0_2px_0_#0b0b0f] disabled:border-[#cfc8bd] disabled:bg-transparent disabled:text-[#b7afa4] disabled:shadow-none"
          >
            <CheckIcon className="h-4 w-4" />
            {pending.length > 0 && pending.length < total ? `Check ${pending.length} card${pending.length === 1 ? "" : "s"}` : "Check answers"}
          </button>
        </div>
      </div>

      <DragOverlay>
        {activePair ? (
          <div className="w-[150px] rotate-3 scale-105 drop-shadow-[0_10px_0_rgba(11,11,15,0.25)]">
            <AnswerFace pair={activePair} fill={false} showGrip />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}