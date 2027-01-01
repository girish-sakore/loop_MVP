export const PROMO_ERRORS = {
  EMPTY: "Enter a code.",
  INVALID: "That code isn't valid.",
  EXPIRED: "This code has expired.",
  EXHAUSTED: "This code has been fully redeemed.",
  ALREADY_USED: "You've already used this code.",
  BLOCKED_SUBSCRIPTION:
    "Promo codes can be used once your subscription ends or your trial is over.",
  RATE_LIMITED: "Too many attempts. Try again in a few minutes.",
  FAILED: "Something went wrong. Your code hasn't been used, so try again.",
} as const;

export type PromoErrorCode = keyof typeof PROMO_ERRORS;

/** Trim, uppercase, and drop spaces and hyphens so "abcd-efgh" works. */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "");
}

// No 0/O or 1/I, so codes read clearly when typed from a screen or a printout.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCode(length = 12): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

export function formatCode(code: string): string {
  return code.match(/.{1,4}/g)?.join("-") ?? code;
}