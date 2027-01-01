"use client";

import Link from "next/link";
import {
  useRazorpayCheckout,
  type CheckoutState,
} from "@/hooks/use-razorpay-checkout";
import { PRICE, TRIAL_DAYS, type PlanKey } from "@/lib/plan-display";

interface PricingFooterProps {
  plan: PlanKey;
  userEmail?: string;
  userName?: string;
  trialEligible: boolean;
}

const LABEL: Record<CheckoutState, string> = {
  idle: `Start ${TRIAL_DAYS}-day free trial`,
  creating: "Preparing…",
  waiting_payment: "Set up payment…",
  verifying: "Confirming…",
  delayed: "Processing…",
  success: "You're in",
  error: "Try again",
};

export function PricingFooter({ plan, userEmail, userName, trialEligible }: PricingFooterProps) {
  const { startCheckout, state, error } = useRazorpayCheckout({
    plan,
    userEmail,
    userName,
  });

  const price = PRICE[plan];
  const busy =
    state === "creating" || state === "waiting_payment" || state === "verifying";
  const locked = busy || state === "success" || state === "delayed";

  return (
    <section className="p-checkout">
      <div className="p-summary">
        <span>
          <b>Loop Premium · {price.amount} / {price.period}</b>
          <br />
          {trialEligible
            ? `Free for ${TRIAL_DAYS} days, then ${price.amount} / ${price.period}. Auto-debit, cancel anytime.`
            : `${price.amount} / ${price.period}, billed automatically. Cancel anytime.`}
        </span>
      </div>

      {userEmail && <p className="p-foot">Signed in as {userEmail}</p>}

      {state === "success" && (
        <div className="p-msg p-msg--ok" role="status">
          You&apos;re in. Every game and the full archive are unlocked.
        </div>
      )}

      {state === "delayed" && (
        <div className="p-msg" role="status">
          Payment received. Your access will appear within a few minutes. Refresh the page if it doesn&apos;t.
        </div>
      )}

      {error && (
        <div className="p-msg p-msg--err" role="alert">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={startCheckout}
        disabled={locked}
        className="l-btn l-btn--primary p-cta"
      >
        {LABEL[state]}
      </button>

      <p className="p-reassure">
        Secure payment via Razorpay. Renews automatically until you cancel.
      </p>

      <div className="p-foot">
        <nav aria-label="Legal">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refunds">Refunds</Link>
        </nav>
      </div>
    </section>
  );
}