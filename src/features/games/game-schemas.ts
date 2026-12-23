import { z } from "zod";
import type { BorderHopStage } from "@/types/gameplay";
import { validateRoute } from "@/features/interactions/border-hop/border-hop-rules";

/* ---------- primitives ---------- */

const text = z.string().trim().min(1, "Required");
const optText = z.string().trim().optional();
const imageUrl = z
  .string()
  .trim()
  .refine(
    (v) => v.startsWith("https://") || v.startsWith("/") || /^img\/[a-f0-9]{12}-[a-z0-9-]+\.webp$/.test(v),
    "Must be an uploaded image, an https:// URL or a /public path",
  );
const feedback = z.object({ correct: text, incorrect: text });
const direction = z.enum(["up", "down", "left", "right"]);
const stageId = z.string().regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - and _ only");
const hintId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, "Letters, numbers, - and _ only");
const hintList = z.array(z.object({ id: hintId, text })).max(10).superRefine((value, ctx) => {
  if (dupes(value.map((hint) => hint.id)).length) bad(ctx, "Hint ids must be unique");
}).optional();
const hintFields = { hints: hintList, hintsAllowed: z.number().int().min(0).max(10).optional() };

const summary = z
  .object({
    body: text,
    sources: z
      .array(z.object({ label: text, url: z.string().trim().url().refine((u) => u.startsWith("https://"), "Must be https://") }))
      .max(4)
      .optional(),
  })
  .optional();
// Fields every substage shares. Unknown keys (old ids, mapTitle...) are stripped by default.
const base = {
  id: stageId.optional(),
  question: text,
  attemptsAllowed: z.number().int().min(1).max(10).default(3),
  points: z.number().int().min(0).default(100),
  ...hintFields,
  summary,
};

const placeholderIds = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
const dupes = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

function bad(ctx: z.RefinementCtx, message: string, path: (string | number)[] = []) {
  ctx.addIssue({ code: "custom", message, path });
}

function checkHints(items: Array<{ hints?: { id: string }[]; hintsAllowed?: number }>, ctx: z.RefinementCtx, path: (string | number)[]) {
  items.forEach((item, index) => {
    if (item.hints?.length && (item.hintsAllowed ?? 0) > item.hints.length) {
      bad(ctx, "hintsAllowed exceeds the number of hints", [...path, index, "hintsAllowed"]);
    }
  });
}

/* ---------- substage schemas ---------- */
// Font Awesome class string, e.g. "fa-solid fa-volcano". Letters, digits, spaces, hyphens only.
const faIcon = z
  .string()
  .trim()
  .max(80)
  .regex(/^[a-z0-9 -]+$/i, "Letters, numbers, spaces and - only");

// Any CSS color: #RGB, #RRGGBB, #RRGGBBAA, or a plain name like "white".
const cssColor = z
  .string()
  .trim()
  .regex(
    /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,30})$/,
    "Use a hex color (#fff, #RRGGBB) or a color name",
  );
const imageSelect = z.object({
  ...base,
  hideLabels: z.boolean().optional(),
  options: z
    .array(z.object({ id: text, label: text, image: imageUrl, isCorrect: z.boolean(), feedback: text }))
    .min(2)
    .max(4),
}).superRefine((s, ctx) => {
  const correct = s.options.filter((o) => o.isCorrect).length;
  if (correct !== 1) bad(ctx, `Exactly one option must be correct (found ${correct})`, ["options"]);
});

const swipe = z.object({
  ...base,
  statement: z.string().default(""),
  card: z.object({ title: text, subtitle: optText, image: imageUrl.optional() }),
  left: z.object({ label: text, icon: optText }),
  right: z.object({ label: text, icon: optText }),
  correctDirection: z.enum(["left", "right"]),
  feedback,
});

const fillBlank = z.object({
  ...base,
  prompt: text,
  blanks: z.array(z.object({ id: hintId, answer: text, ...hintFields })).min(1),
  options: z.array(z.object({ id: text, word: text })).min(1),
}).superRefine((s, ctx) => {
  const blankIds = s.blanks.map((b) => b.id).sort().join();
  const inPrompt = [...new Set(placeholderIds(s.prompt))].sort().join();
  if (blankIds !== inPrompt) bad(ctx, "Blanks must match the {{placeholders}} in the prompt", ["prompt"]);
  const words = s.options.map((o) => o.word.toLowerCase());
  s.blanks.forEach((b, i) => {
    if (!words.includes(b.answer.toLowerCase())) bad(ctx, `Answer "${b.answer}" is missing from options`, ["blanks", i, "answer"]);
  });
  checkHints(s.blanks, ctx, ["blanks"]);
});

const fillBlankText = z.object({
  ...base,
  prompt: text,
  introLabel: optText,
  blanks: z.array(z.object({
    id: hintId,
    answer: text,
    acceptedAnswers: z.array(text).max(10).optional(),
    hint: optText,
    ...hintFields,
  })).min(1),
  feedback,
}).superRefine((s, ctx) => {
  const blankIds = s.blanks.map((b) => b.id).sort().join();
  const inPrompt = [...new Set(placeholderIds(s.prompt))].sort().join();
  if (blankIds !== inPrompt) bad(ctx, "Blanks must match the {{placeholders}} in the prompt", ["prompt"]);
  checkHints(s.blanks, ctx, ["blanks"]);
  if (s.hintsAllowed !== undefined) bad(ctx, "Set hintsAllowed on each blank. A stage-level cap is ignored for this game.", ["hintsAllowed"]);
});

const timelineBuilder = z.object({
  ...base,
  instructions: text,
  estimatedTime: optText,
  events: z
    .array(z.object({ id: text, title: text, year: text, description: text, order: z.number().int(), image: imageUrl.optional() }))
    .min(2),
}).superRefine((s, ctx) => {
  const orders = s.events.map((e) => String(e.order));
  if (dupes(orders).length) bad(ctx, "Event order values must be unique", ["events"]);
  if (s.hints) bad(ctx, "Timeline hints are count-only. Set hintsAllowed and omit hints.", ["hints"]);
  if ((s.hintsAllowed ?? 0) > s.events.length - 1) {
    bad(ctx, "hintsAllowed can't exceed the number of cards to place", ["hintsAllowed"]);
  }
});

const reorder = z.object({
  ...base,
  prompt: text,
  items: z.array(z.object({ id: text, label: text, order: z.number().int() })).min(2),
});

const fourWaySwipe = z.object({
  ...base,
  category: optText,
  prompt: optText,
  image: imageUrl.optional(),
  imageAlt: optText,
  clue: optText,
  answers: z.object({
    up: z.object({ label: text, icon: optText }),
    down: z.object({ label: text, icon: optText }),
    left: z.object({ label: text, icon: optText }),
    right: z.object({ label: text, icon: optText }),
  }),
  correctDirection: direction,
  feedback,
}).superRefine((s, ctx) => {
  checkHints([s], ctx, []);
});

const dragDrop = z.object({
  ...base,
  prompt: text,
  introLabel: optText,
  learning: z.object({ title: text, message: text, takeaway: text }).optional(),
  map: z.object({
    title: text,
    pattern: optText,
    pathStyle: z.enum(["orthogonal", "direct", "curved"]).optional(),
    cardSize: z.object({ width: z.number(), height: z.number() }).optional(),
    bubbleSize: z.number().optional(),
    slots: z
      .array(z.object({ id: text, label: text, answerCardId: text, x: z.number().optional(), y: z.number().optional(), anchor: optText }))
      .min(1),
    relations: z
      .array(z.object({ id: text, label: text, slotIds: z.array(text).min(1), x: z.number().optional(), y: z.number().optional(), anchor: optText, color: optText }))
      .min(1),
    paths: z.array(z.object({ id: text, points: z.array(z.object({ x: z.number(), y: z.number() })) })).optional(),
  }),
  cards: z.array(z.object({ id: text, title: text, image: imageUrl.optional(), color: optText })).min(1),
  feedback,
}).superRefine((s, ctx) => {
  const cardIds = s.cards.map((c) => c.id);
  const slotIds = s.map.slots.map((x) => x.id);
  if (dupes(cardIds).length) bad(ctx, "Card ids must be unique", ["cards"]);
  if (dupes(slotIds).length) bad(ctx, "Slot ids must be unique", ["map", "slots"]);
  s.map.slots.forEach((slot, i) => {
    if (!cardIds.includes(slot.answerCardId)) bad(ctx, `answerCardId "${slot.answerCardId}" is not in cards`, ["map", "slots", i, "answerCardId"]);
  });
  s.map.relations.forEach((rel, i) => {
    rel.slotIds.forEach((id, j) => {
      if (!slotIds.includes(id)) bad(ctx, `slotId "${id}" does not exist`, ["map", "relations", i, "slotIds", j]);
    });
  });
});

const clueConnect = z.object({
  ...base,
  prompt: text,
  introLabel: optText,
  maxMistakes: z.number().int().min(0).optional(),
  cases: z
    .array(
      z.object({
        id: hintId,
        ...hintFields,
        summary,
        category: text,
        answer: text,
        icon: optText,
        fact: text,
        clueSlots: z.array(z.object({ x: z.number(), y: z.number() })).min(1),
        clues: z.array(z.object({ id: text, text, isCorrect: z.boolean() })).min(2),
      }),
    )
    .min(1),
  feedback,
}).superRefine((s, ctx) => {
  s.cases.forEach((c, i) => {
    if (c.clueSlots.length < c.clues.length) bad(ctx, "Needs at least one clueSlot per clue", ["cases", i, "clueSlots"]);
    if (!c.clues.some((x) => x.isCorrect)) bad(ctx, "At least one clue must be correct", ["cases", i, "clues"]);
  });
  checkHints(s.cases, ctx, ["cases"]);
});

const colorMatch = z.object({
  ...base,
  prompt: text,
  introLabel: optText,
  eyebrow: optText,
  title: optText,
  clues: z
    .array(z.object({
      id: text,
      hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a #RRGGBB hex"),
      clue1: text,
      hint: text,
      name: text,
      points: z.number().int().nonnegative().optional(),
      summary,
      icon: faIcon.optional(),
      iconColor: cssColor.optional(),
    }))
    .min(2),
  feedback,
}).superRefine((stage, ctx) => {
  const configured = stage.clues.filter((clue) => clue.points !== undefined);
  if (configured.length > 0 && configured.length !== stage.clues.length) {
    bad(ctx, "Set points for every clue or leave points unset for all clues", ["clues"]);
  }
  if (configured.length === stage.clues.length) {
    const total = configured.reduce((sum, clue) => sum + (clue.points ?? 0), 0);
    if (total !== stage.points) {
      bad(ctx, "Clue points must add up to the stage points", ["clues"]);
    }
  }
});

const answerBackground = z.string().trim().min(1).max(300).optional();

const matchPairAnswer = z.object({
  text: optText,
  image: imageUrl.optional(),
  imageAlt: optText,
  caption: optText,
  emoji: optText,
  background: answerBackground,
}).superRefine((answer, ctx) => {
  const hasVisual = Boolean(answer.image || answer.emoji || answer.background);
  const hasLabel = Boolean(answer.text || answer.caption);
  if (!hasVisual && !hasLabel) bad(ctx, "An answer needs text, an image, an emoji, or a background");
  if (answer.caption && !hasVisual) bad(ctx, "caption needs an image, emoji, or background", ["caption"]);
  if (answer.imageAlt && !answer.image) bad(ctx, "imageAlt needs an image", ["imageAlt"]);
});
const matchPairs = z.object({
  ...base,
  prompt: text,
  introLabel: optText,
  eyebrow: optText,
  title: optText,
  pairs: z.array(z.object({
    id: text,
    clue: text.max(700),
    // The structured form is preferred. The flat fields below are accepted
    // so the supplied HTML example can be imported without a data rewrite.
    answer: matchPairAnswer.optional(),
    text: optText,
    img: imageUrl.optional(),
    pic: optText,
    bg: answerBackground,
    summary,
  }).superRefine((pair, ctx) => {
    const hasFlatAnswer = Boolean(pair.text || pair.img || pair.pic || pair.bg);
    if (!pair.answer && !hasFlatAnswer) {
      bad(ctx, "An answer needs the answer object or text, img, pic, or bg");
    }
    if (pair.answer && hasFlatAnswer) {
      bad(ctx, "Use either answer or the flat text, img, pic, and bg fields, not both");
    }
  }).transform(({ answer, text: answerText, img, pic, bg, ...pair }) => ({
    ...pair,
    answer: answer ?? { text: answerText, image: img, emoji: pic, background: bg },
  }))).min(2).max(12),
  feedback,
}).superRefine((s, ctx) => {
  if (dupes(s.pairs.map((pair) => pair.id)).length) bad(ctx, "Pair ids must be unique", ["pairs"]);
  if (s.hints || s.hintsAllowed !== undefined) bad(ctx, "Hints are not supported for match-pairs");
});

const borderHop = z.object({
  ...base,
  startCountry: text,
  targetCountry: text,
  prompt: optText,
  introLabel: optText,
  maxGuesses: z.number().int().min(1).optional(),
  feedback: feedback.optional(),
}).superRefine((s, ctx) => {
  try {
    validateRoute({ ...s, type: "border-hop" } as unknown as BorderHopStage);
  } catch (e) {
    bad(ctx, e instanceof Error ? e.message : "Invalid border-hop route");
  }
});

const wordRoot = z.object({
  ...base,
  puzzle: z
    .object({
      cols: z.number().int().min(1),
      rows: z.number().int().min(1),
      root: z.object({ word: text, x: z.number(), y: z.number() }),
      clues: z
        .array(z.object({ id: text, x: z.number(), y: z.number(), number: z.number().int(), title: text, text, answer: text }))
        .min(1),
    })
    .optional(),
});

const imageTextAnswer = z.object({
  ...base,
  image: imageUrl,
  answer: text,
  acceptedAnswers: z.array(text).max(10).optional(),
  hint: optText,
  introLabel: optText,
  feedback: feedback.optional(),
});

/* ---------- card (= Game row) schema ---------- */

function card<
  T extends string,
  S extends z.ZodTypeAny,
  E extends z.ZodRawShape = Record<never, never>, // i.e. {}
>(type: T, stage: S, extra?: E) {
  return z.object({
    type: z.literal(type),
    title: text.max(60),
    subtitle: z.string().trim().max(120).optional(),
    isPremium: z.boolean().default(false),
    ...(extra ?? ({} as E)),
    subStages: z.array(stage).min(1).max(50),
  });
}
export const gameCardSchema = z.discriminatedUnion("type", [
  card("image-select", imageSelect),
  card("swipe", swipe),
  card("fill-blank", fillBlank),
  card("fill-blank-text", fillBlankText, {
    inputMode: z.enum(["letters", "text"]).default("letters"),
  }), card("timeline-builder", timelineBuilder),
  card("reorder", reorder),
  card("four-way-swipe", fourWaySwipe),
  card("drag-drop", dragDrop),
  card("clue-connect", clueConnect),
  card("color-match", colorMatch),
  card("match-pairs", matchPairs),
  card("drag-match-pairs", matchPairs),
  card("border-hop", borderHop),
  card("word-root", wordRoot),
  card("image-text-answer", imageTextAnswer),
]);

export const importFileSchema = z.array(gameCardSchema).min(1, "File contains no games").max(100);

export type GameCardInput = z.infer<typeof gameCardSchema>;

/* ---------- error formatting for the import API ---------- */

export function formatImportErrors(error: z.ZodError) {
  return error.issues.map((issue) => {
    const path = issue.path
      .map((p, i) => (typeof p === "number" ? `[${p}]` : i === 0 ? p : `.${String(p)}`))
      .join("");
    return { path: `games${path.startsWith("[") ? "" : "."}${path}`, message: issue.message };
  });
}
