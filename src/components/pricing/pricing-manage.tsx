"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/contact";
import {
  PRICE,
  formatDate,
  type ManagingKind,
  type PlanKey,
} from "@/lib/plan-display";

interface PricingManageProps {
  kind: ManagingKind;
  plan: PlanKey | null;
  premiumUntil: Date | null;
  trialEnd: Date | null;
}

export function PricingManage({ kind, plan, premiumUntil, trialEnd }: PricingManageProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const planKey: PlanKey = plan ?? "yearly";
  const price = PRICE[planKey];
  const planName = planKey === "yearly" ? "Yearly" : "Monthly";

  const copy =
    kind === "trialing"
      ? {
          title: "Free trial running",
          body: `Trial ends ${formatDate(trialEnd)}. Then ${price.amount} / ${price.period}, renewing automatically.`,
        }
      : kind === "cancelling"
        ? {
            title: "Premium is ending",
            body: `You keep access until ${formatDate(premiumUntil)}. It won't renew.`,
          }
        : {
            title: `${planName} Premium is active`,
            body: `Renews on ${formatDate(premiumUntil)}.`,
          };

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/payment/cancel", { method: "POST" });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error ?? "Could not cancel.");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <section className="p-checkout">
      <div className="p-card p-card--hl">
        <h2 className="l-display">{copy.title}</h2>
        <p>{copy.body}</p>
      </div>

      {error && (
        <div className="p-msg p-msg--err" role="alert">
          {error}
        </div>
      )}

      <Link href="/map" className="l-btn l-btn--primary p-cta">
        Continue playing
      </Link>

      {kind !== "cancelling" &&
        (confirming ? (
          <div>
            <p className="p-foot">
              You keep access until {formatDate(premiumUntil)}. You won&apos;t be charged again.
            </p>
            <button
              type="button"
              className="l-btn p-cta"
              onClick={cancel}
              disabled={busy}
            >
              {busy ? "Cancelling…" : "Yes, cancel renewal"}
            </button>
            <button
              type="button"
              className="p-foot"
              onClick={() => setConfirming(false)}
              disabled={busy}
            >
              Keep my subscription
            </button>
          </div>
        ) : (
          <button type="button" className="p-foot" onClick={() => setConfirming(true)}>
            Cancel renewal
          </button>
        ))}

      <p className="p-foot">
        Questions? <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </p>
    </section>
  );
}