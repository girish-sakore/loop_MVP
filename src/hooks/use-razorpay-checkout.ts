"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { isManagingKind, type PlanKey, type BillingKind } from "@/lib/plan-display";

export type CheckoutState =
  | "idle"
  | "creating"
  | "waiting_payment"
  | "verifying"
  | "delayed"
  | "success"
  | "error";

type SuccessResponse = {
  razorpay_payment_id: string;
  razorpay_subscription_id?: string;
  razorpay_signature: string;
};

type Options = {
  plan: PlanKey;
  userEmail?: string;
  userName?: string;
  onSuccess?: () => void;
};

const DISMISSED = "dismissed";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls until the webhook has recorded the subscription. Returns false on timeout. */
async function waitForSubscription(timeoutMs = 10_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch("/api/payment/status", { cache: "no-store" });
      if (res.ok) {
        const s = (await res.json()) as { kind: BillingKind };
        if (isManagingKind(s.kind)) return true;
      }
    } catch {
      // Network blip: keep polling until the deadline.
    }
    await sleep(1500);
  }
  return false;
}

export function useRazorpayCheckout({ plan, userEmail, userName, onSuccess }: Options) {
  const router = useRouter();
  const [state, setState] = useState<CheckoutState>("idle");
  const [error, setError] = useState<string | null>(null);

  const startCheckout = useCallback(async () => {
    setError(null);
    setState("creating");

    // Runs after Razorpay reports success. Verify, then wait for the webhook.
    const finish = async (response: SuccessResponse) => {
      setState("verifying");
      const verifyRes = await fetch("/api/payment/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_subscription_id: response.razorpay_subscription_id,
          razorpay_signature: response.razorpay_signature,
        }),
      });
      if (!verifyRes.ok) {
        const d = (await verifyRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error ?? "Verification failed.");
      }

      const active = await waitForSubscription();
      setState(active ? "success" : "delayed");
      onSuccess?.();
      router.refresh();
    };

    try {
      const res = await fetch("/api/payment/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error ?? "Could not start checkout.");
      }
      const { subscriptionId, keyId } = (await res.json()) as {
        subscriptionId: string;
        keyId: string;
      };

      await loadRazorpayScript();
      if (!window.Razorpay) {
        throw new Error("Razorpay failed to load. Check your connection.");
      }

      setState("waiting_payment");

      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: keyId,
          name: "Loop",
          description:
            plan === "yearly"
              ? "Yearly Premium, after free trial"
              : "Monthly Premium, after free trial",
          subscription_id: subscriptionId,
          recurring: "1",
          prefill: { email: userEmail ?? "", name: userName ?? "" },
          theme: { color: "#3a6757" },
          modal: {
            ondismiss: () => reject(new Error(DISMISSED)),
          },
          handler: (response) => {
            finish(response).then(resolve, reject);
          },
        });

        rzp.on("payment.failed", (res) => {
          reject(new Error(res.error?.description ?? "Payment failed. Please try again."));
        });

        rzp.open();
      });
    } catch (err) {
      if (err instanceof Error && err.message === DISMISSED) {
        setState("idle");
        return;
      }
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("error");
    }
  }, [plan, userEmail, userName, onSuccess, router]);

  return { startCheckout, state, error };
}

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.getElementById("razorpay-script")) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.id = "razorpay-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Razorpay script."));
    document.body.appendChild(script);
  });
}