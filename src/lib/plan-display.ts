export type PlanKey = "monthly" | "yearly";

export type BillingKind =
  | "none"
  | "trialing"
  | "active"
  | "cancelling"
  | "halted"
  | "legacy";

export type ManagingKind = Extract<BillingKind, "trialing" | "active" | "cancelling">;

export const TRIAL_DAYS = 7;

export const PRICE = {
  monthly: { amount: "₹99", period: "month" },
  yearly: { amount: "₹699", period: "year" },
} as const;

export function isPlanKey(v: unknown): v is PlanKey {
  return v === "monthly" || v === "yearly";
}

export function isManagingKind(k: BillingKind): k is ManagingKind {
  return k === "trialing" || k === "active" || k === "cancelling";
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(d));
}