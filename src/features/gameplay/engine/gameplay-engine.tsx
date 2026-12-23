"use client";

// features/gameplay/engine/gameplay-engine.tsx

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FeedbackModal } from "@/components/feedback/feedback-modal";
import { InteractionRenderer } from "@/features/gameplay/renderer/interaction-renderer";
import { GameplayShell } from "@/features/gameplay/shell/gameplay-shell";
import { useGameplayStore } from "@/stores/gameplay-store";
import { useProgressSync } from "@/features/gameplay/progress/use-progress-sync";
import {
  SNAPSHOT_VERSION,
  compareProgress,
  mergeSnapshots,
  normalizeSnapshot,
  pickSnapshot,
  progressStorageKey,
  restoreSnapshot,
  saveSnapshot,
  type AnswerResults,
  type GameplaySnapshot,
  type InteractionState,
  type StoredProgress,
} from "@/features/gameplay/progress/resume";
import type { Stage, StageHints } from "@/types/gameplay";
import { createHintsApi } from "@/features/gameplay/hints/api";
import { buildHintPlan, usageKey } from "@/features/gameplay/hints/registry";
import { closePreviewTab } from "@/features/gameplay/preview/close-preview";
import { deckStages, nextIndexAfterStage } from "@/features/gameplay/engine/deck";
import { assetUrl } from "@/lib/assets";
import { collectImages } from "@/lib/image-refs";
import {
  EMPTY_REPLAY_TOTALS,
  ReplayAttempt,
  addAttempt,
  replayTotalsQuery,
  type ReplayTotals,
} from "@/features/replay/totals";
import { withSlowLoading } from "@/lib/navigation-loading";
import { preloadInteraction } from "@/features/gameplay/renderer/interaction-loaders";

interface GameplayEngineProps {
  editionId: string;
  nodeId: string;
  stages: Stage[];
  initialStage?: number;
  initialProgress?: StoredProgress;
  userId: string;
  /** Replays are deliberately local-only and never alter recorded progress. */
  mode?: "normal" | "replay";
  preview?: boolean;
  exitHref?: string; //  fallback if the tab can't close
  summaryHref?: string;  // where a finished preview goes
  editionTitle?: string; // for guide screens 
  inputMode?: "letters" | "text"; //for in text or letter input mode in fill-blank-text interaction
  replayNextNodeId?: string | null; /** Replay only: the next node in play order, or null on the last node. */
  replayTotals?: ReplayTotals; /** Replay only: totals of nodes already replayed in this run. */
}

const EMPTY: string[] = [];
const IMAGE_PREFETCH_CONCURRENCY = 2;
const IMAGE_PREFETCH_STAGE_WINDOW = 3; // Current stage plus the next two.

// Kept for the lifetime of the gameplay bundle so a retry, replay, or React
// remount never starts another request for an image that was already warmed.
const requestedImageUrls = new Set<string>();

function prefetchImages(urls: readonly string[]) {
  const pending = urls.filter((url) => {
    if (requestedImageUrls.has(url)) return false;
    requestedImageUrls.add(url);
    return true;
  });
  let next = 0;

  function loadNext() {
    const src = pending[next++];
    if (!src) return;

    const image = new window.Image();
    image.decoding = "async";
    image.onload = loadNext;
    image.onerror = loadNext;
    image.src = src;
  }

  for (let index = 0; index < Math.min(IMAGE_PREFETCH_CONCURRENCY, pending.length); index += 1) {
    loadNext();
  }
}

/**
 * ColorMatch used to submit one stage-level answer. A saved board that was
 * already passed during that version has no clue ledger for completion to
 * persist. Repair only that unambiguous, fully-passed final stage.
 */
function repairPassedColorMatchLedger(
  stage: Stage | undefined,
  stagePassed: boolean,
  answerResults: AnswerResults,
): AnswerResults {
  if (!stagePassed || stage?.type !== "color-match" || !Array.isArray(stage.clues)) return answerResults;

  const questionIds = stage.clues.map((clue) => `${stage.id}:${clue.id}`);
  if (questionIds.every((questionId) => answerResults[questionId])) return answerResults;

  const repaired = { ...answerResults };
  // Remove the old all-or-nothing answer if this node was started before the
  // clue-level ledger was introduced.
  delete repaired[stage.id];

  const updatedAt = Date.now();
  const points = stage.clues.length > 0 ? stage.points / stage.clues.length : 0;
  for (const clue of stage.clues) {
    repaired[`${stage.id}:${clue.id}`] = {
      isCorrect: true,
      points: clue.points ?? points,
      updatedAt,
    };
  }
  return repaired;
}

export function GameplayEngine({
  editionId, nodeId, userId, stages, initialStage = 0, initialProgress, mode = "normal", preview = false, exitHref, summaryHref = "", editionTitle, inputMode, replayNextNodeId = null, replayTotals = EMPTY_REPLAY_TOTALS }: GameplayEngineProps) {
  const router = useRouter();
  const isReplay = mode === "replay";
  const hasNavigated = useRef(false);
  const [initializedKey, setInitializedKey] = useState<string | null>(null);
  const answerLocked = useRef(true);
  const [retryCount, setRetryCount] = useState(0);
  // Bumped when another device is ahead, so the game remounts with the new state.
  const [epoch, setEpoch] = useState(0);
  const [feedback, setFeedback] = useState<{ open: boolean; correct: boolean; message: string; singlePass?: boolean; allowSkip?: boolean }>(
    { open: false, correct: false, message: "" });
  const [introState, setIntroState] = useState<{ key: string; dismissed: boolean } | null>(null);
  const {
    currentStage,
    attemptsRemaining,
    answerResults,
    stagePassed,
    completed,
    hintsUsed,
    interactionState,
    restore,
    registerResult,
    nextStage,
    setInteractionState,
    clearInteractionState,
    revealHint,
    applyRemoteHints,
  } = useGameplayStore();

  const stage = stages[currentStage];
  const totalAttempts = stage?.attemptsAllowed ?? 3;
  const progress = useMemo(() => (currentStage / stages.length) * 100, [currentStage, stages.length]);
  const gameplayKey = progressStorageKey(userId, editionId, nodeId);
  // Distinguishes a replay navigation from normal play if Next preserves this
  // client component while only the URL query string changes.
  const sessionKey = isReplay ? `${gameplayKey}:replay` : gameplayKey;
  // Replays keep their own local copy, so they never overwrite a normal in-progress node.
  const storageKey = isReplay ? `${gameplayKey}:replay` : gameplayKey;
  const introDismissed = introState?.key === sessionKey ? introState.dismissed : false;
  const ready = initializedKey === sessionKey;
  const imageUrlsToPrefetch = useMemo(
    () => [...new Set(
      collectImages(stages.slice(currentStage, currentStage + IMAGE_PREFETCH_STAGE_WINDOW))
        .map(assetUrl),
    )],
    [currentStage, stages],
  );

  // The first run is while the guide is visible. On later substages this moves
  // forward with the player, keeping upcoming image-heavy screens ready
  // without downloading a whole long game upfront.
  useEffect(() => {
    if (!ready) return;
    prefetchImages(imageUrlsToPrefetch);
  }, [imageUrlsToPrefetch, ready]);

  // Warm the current and next stage's code so stage changes never wait on a download.
  useEffect(() => {
    if (!ready) return;
    preloadInteraction(stage?.type);
    preloadInteraction(stages[nextIndexAfterStage(stages, currentStage)]?.type);
  }, [ready, stage?.type, stages, currentStage]);
  
  const applySnapshot = useCallback((snapshot: GameplaySnapshot) => {
    restore(snapshot);
    hasNavigated.current = false;
    const locked = snapshot.stagePassed || snapshot.attemptsRemaining === 0;
    answerLocked.current = locked;

    const deck = deckStages(stages, snapshot.currentStage);
    if (deck.length > 0 && snapshot.stagePassed) {
      const right = deck.filter((s) => snapshot.answerResults[s.id]?.isCorrect).length;
      setFeedback({
        open: true,
        correct: !!snapshot.answerResults[deck[deck.length - 1].id]?.isCorrect,
        message: `You got ${right} of ${deck.length} right.`,
        singlePass: true,
      });
    } else {
      setFeedback({
        open: locked,
        correct: snapshot.stagePassed,
        message: snapshot.stagePassed
          ? "You already completed this stage. Continue to the next one."
          : locked ? "No attempts remaining for this stage." : "",
      });
    }
    const started = snapshot.totalAnswers > 0 || snapshot.currentStage > 0;
    setIntroState((prev) => ({
      key: sessionKey,
      dismissed: (prev?.key === sessionKey && prev.dismissed) || started,
    }));
  }, [restore, sessionKey, stages]);

  const handleRemote = useCallback((remote: GameplaySnapshot) => {
    if (isReplay) return;
    if (hasNavigated.current) return;
    const local = pickSnapshot(useGameplayStore.getState());
    const progressComparison = compareProgress(remote, local);
    const merged = mergeSnapshots(local, remote);
    if (progressComparison > 0) {
      // Another device is further along: adopt it and remount the game.
      // The stage differs from what we had, so drop any local game-in-progress
      // state — it belonged to the old stage.
      const remoteAhead = { ...merged, interactionState: {} };
      applySnapshot(remoteAhead);
      try { saveSnapshot(localStorage, gameplayKey, remoteAhead); } catch { /* storage blocked */ }
      setEpoch((e) => e + 1);
    } else {
      // A retry can replace an answer without changing the stage index or
      // answer count. Merge that per-question update even when neither device
      // is structurally further ahead.
      if (JSON.stringify(merged.answerResults) !== JSON.stringify(local.answerResults)) {
        restore({ ...merged, interactionState: local.interactionState });
      }
      applyRemoteHints(remote.hintsUsed);
    }
  }, [applySnapshot, applyRemoteHints, gameplayKey, isReplay, restore]);

  const { save, flush } = useProgressSync({
    editionId,
    nodeId,
    storageKey: gameplayKey,
    enabled: ready && !isReplay,
    onRemote: handleRemote,
    preview,
  });

  // Game-state and mid-node saves: local only. Replays never call the network here.
  const saveLocalOnly = useCallback(() => {
    if (preview) return;
    try { saveSnapshot(localStorage, storageKey, pickSnapshot(useGameplayStore.getState())); } catch { /* storage blocked */ }
  }, [storageKey, preview]);

  // Stage-level change. Normal play pushes to the server. Replay only saves locally.
  const syncStage = useCallback(() => {
    if (isReplay) {
      saveLocalOnly();
      return;
    }
    save(pickSnapshot(useGameplayStore.getState()));
  }, [isReplay, save, saveLocalOnly]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;

      const server: GameplaySnapshot = normalizeSnapshot(initialProgress) ?? {
        version: SNAPSHOT_VERSION,
        updatedAt: 0,
        currentStage: initialStage,
        attemptsRemaining: stages[initialStage]?.attemptsAllowed ?? 0,
        stagePassed: false,
        score: 0,
        correctAnswers: 0,
        totalAnswers: 0,
        answerResults: {},
        hintsUsed: {},
        interactionState: {},
      };

      // Replays have no server row, so `server` is a fresh start and only local
      // mid-node state can move the game forward.
      let snapshot = server;
      if (!preview) {
        try {
          snapshot = restoreSnapshot(localStorage, storageKey, server, stages.map((item) => item.attemptsAllowed));
        } catch { /* Fall back to server progress if storage is blocked. */ }
      }

      applySnapshot(snapshot);
      setInitializedKey(sessionKey);
      if (!isReplay) save(snapshot);
    });
    return () => { cancelled = true; };
  }, [stages, initialStage, initialProgress, sessionKey, storageKey, applySnapshot, isReplay, save, preview]);

  const completeProgress = useCallback(async (): Promise<ReplayAttempt | null> => {
    if (preview) return null;
    const completionResults = repairPassedColorMatchLedger(stage, stagePassed, answerResults);

    if (isReplay) {
      const res = await fetch("/api/progress/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ editionId, nodeId, answerResults: completionResults, replay: true }),
      });
      if (!res.ok) throw new Error(`Replay completion failed: ${res.status}`);
      const data = (await res.json()) as { attempt?: ReplayAttempt };
      try { localStorage.removeItem(storageKey); } catch { /* storage blocked */ }
      return data.attempt ?? null;
    }

    flush();
    await fetch("/api/progress/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ editionId, nodeId, answerResults: completionResults }),
    }).catch(() => { });
    try { localStorage.removeItem(storageKey); } catch { /* storage blocked */ }
    return null;
  }, [editionId, nodeId, preview, stage, stagePassed, answerResults, storageKey, flush, isReplay]);

  useEffect(() => {
    if (!ready) return;
    if ((completed || !stage) && !hasNavigated.current) {
      const run = preview
        ? completeProgress()
        : withSlowLoading(completeProgress, { keepUntilNavigation: true });
      run
        .then((attempt) => {
          if (preview) {
            window.location.assign(summaryHref || exitHref || "/admin");
            return;
          }
          if (isReplay) {
            const totals = attempt ? addAttempt(replayTotals, attempt) : replayTotals;
            const query = replayTotalsQuery(totals);
            router.replace(
              replayNextNodeId
                ? `/replay/${editionId}/${replayNextNodeId}?${query}`
                : `/replay/${editionId}/summary?${query}`,
            );
            return;
          }
          router.replace(`/summary?edition=${editionId}`);
        })
        .catch(() => {
          // TODO: show a retry state. Otherwise the player is stuck on the last stage.
        });
    }
  }, [ready, completed, stage, completeProgress, router, preview, summaryHref, exitHref, isReplay, editionId, replayNextNodeId, replayTotals]);


  const handleInteractionStateChange = useCallback((stageId: string, state: InteractionState) => {
    setInteractionState(stageId, state);
    saveLocalOnly();
  }, [setInteractionState, saveLocalOnly]);

  function handleAnswer({
    correct,
    feedback: message,
    points,
    results,
    singlePass,
    allowSkip,
  }: {
    correct: boolean;
    feedback: string;
    points?: number;
    results?: Array<{ questionId: string; isCorrect: boolean; points: number }>;
    singlePass?: boolean;
    allowSkip?: boolean;
  }) {
    if (answerLocked.current) return;
    registerResult({
      correct: singlePass ? true : correct,
      results: results ?? [{
        questionId: stage?.id ?? "",
        isCorrect: correct,
        points: points ?? stage?.points ?? 0,
      }],
    });
    const snapshot = useGameplayStore.getState();
    answerLocked.current = snapshot.stagePassed || snapshot.attemptsRemaining === 0;
    setFeedback({ open: true, correct, message, singlePass, allowSkip });
    syncStage();
  }

  function handleRetry() {
    if (answerLocked.current) return;
    clearInteractionState(stage.id);
    syncStage();
    setRetryCount((c) => c + 1);
    setFeedback({ open: false, correct: false, message: "" });
  }

  function handleSkip() {
    setFeedback((s) => ({ ...s, open: false }));
    if (!stage) return;
    advanceStage();
  }
  async function advanceStage() {
    const nextIndex = nextIndexAfterStage(stages, currentStage);
    const nextAttempts = stages[nextIndex]?.attemptsAllowed ?? 0;
    nextStage(stages.length, nextAttempts, nextIndex);
    answerLocked.current = false;
    if (nextIndex < stages.length) syncStage();
  }

  async function handleContinue() {
    setFeedback((s) => ({ ...s, open: false }));
    if (!stage) return;
    if (feedback.singlePass || feedback.correct || attemptsRemaining <= 0) {
      await advanceStage();
    }
  }

  const plan = useMemo(() => (stage ? buildHintPlan(stage, stages) : null), [stage, stages]);
  const bucket = stage ? usageKey(stage) : "";
  const used = hintsUsed[bucket] ?? EMPTY;
  const hints = useMemo<StageHints | undefined>(() => {
    if (!stage || !plan) return undefined;
    return createHintsApi(plan, used, (id, group) => {
      const had = (useGameplayStore.getState().hintsUsed[bucket] ?? []).includes(id);
      const ok = revealHint(bucket, id, group, plan);
      if (ok && !had) syncStage();
      return ok;
    });
  }, [stage, plan, bucket, used, revealHint, syncStage]);

  if ((completed || !stage) && hasNavigated.current) {
    return null;
  }

  if (!stage) return null;
  if (!ready) return null;

  return (
    <>
      <GameplayShell
        stageLabel={`Stage ${currentStage + 1} of ${stages.length}`}
        progress={progress}
        attemptsRemaining={attemptsRemaining}
        totalAttempts={totalAttempts}
        onClose={preview ? () => closePreviewTab(exitHref ?? "/admin", router.push) : undefined}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`${stage.id}:${epoch}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.2 }}
          >
            <InteractionRenderer
              stage={stage}
              stages={stages}
              disabled={feedback.open}
              retryCount={retryCount}
              attemptsRemaining={attemptsRemaining}
              onAnswer={handleAnswer}
              showIntro={!introDismissed}
              onIntroComplete={() => setIntroState({ key: sessionKey, dismissed: true })}
              hints={hints}
              interactionState={interactionState[stage.id]}
              onInteractionStateChange={(s) => handleInteractionStateChange(stage.id, s)}
              editionTitle={editionTitle} // new
              inputMode={inputMode} // for in text or letter input mode in fill-blank-text interaction
            />
          </motion.div>
        </AnimatePresence>
      </GameplayShell>

      <FeedbackModal
        open={feedback.open}
        correct={feedback.correct}
        singlePass={feedback.singlePass}
        allowSkip={feedback.allowSkip}
        message={feedback.message}
        attemptsRemaining={attemptsRemaining}
        onContinue={handleContinue}
        onRetry={handleRetry}
        onSkip={handleSkip}
      />
    </>
  );
}
