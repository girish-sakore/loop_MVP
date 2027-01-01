export const FEEDBACK_TAG_IDS = [
  "interesting_facts",
  "fair_questions",
  "too_obvious",
  "too_obscure",
  "unclear_wording",
  "something_broke",
] as const;

export type FeedbackTag = (typeof FEEDBACK_TAG_IDS)[number];

export const FEEDBACK_TAG_LABELS: Record<FeedbackTag, string> = {
  interesting_facts: "Interesting facts",
  fair_questions: "Fair questions",
  too_obvious: "Too obvious",
  too_obscure: "Too obscure",
  unclear_wording: "Unclear wording",
  something_broke: "Something broke",
};