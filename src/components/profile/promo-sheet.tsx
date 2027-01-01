"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { PROMO_ERRORS, normalizeCode, formatCode } from "@/lib/promo-code";

type RedeemSuccess = {
  ok: true;
  premiumUntil: string;
  addedDays: number;
  wasPremium: boolean;
};

interface PromoSheetProps {
  blocked: boolean;
  onClose: () => void;
}

const MAX_CODE_LENGTH = 12;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export default function PromoSheet({ blocked, onClose }: PromoSheetProps) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RedeemSuccess | null>(null);

  // Lock background scroll while open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Escape closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function handleChange(raw: string) {
    const code = normalizeCode(raw).slice(0, MAX_CODE_LENGTH);
    setValue(formatCode(code));
    if (error) setError(null);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    const code = normalizeCode(value);
    if (!code) {
      setError(PROMO_ERRORS.EMPTY);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/promo/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.ok) {
        setResult(data as RedeemSuccess);
        // Refresh behind the sheet so the plan badge and library update.
        router.refresh();
      } else {
        setError(data?.message ?? PROMO_ERRORS.FAILED);
      }
    } catch {
      setError(PROMO_ERRORS.FAILED);
    } finally {
      setBusy(false);
    }
  }

  const handleScrim = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const closeButton = (
    <button
      type="button"
      className="library-popup-close"
      onClick={onClose}
      aria-label="Close"
    >
      ×
    </button>
  );

  let content: React.ReactNode;

  if (blocked) {
    content = (
      <>
        <h2 id="promo-title" className="promo-title">Not available yet</h2>
        <p className="promo-body">{PROMO_ERRORS.BLOCKED_SUBSCRIPTION}</p>
        <button type="button" className="promo-cta" onClick={onClose}>
          GOT IT
        </button>
      </>
    );
  } else if (result) {
    content = (
      <>
        <h2 id="promo-title" className="promo-title">Code redeemed</h2>
        <p className="promo-days">+{result.addedDays} DAYS</p>
        <p className="promo-body">
          {result.wasPremium
            ? `Added to your current access. Premium now runs until ${fmtDate(result.premiumUntil)}.`
            : `Premium is active until ${fmtDate(result.premiumUntil)}.`}
        </p>
        <button type="button" className="promo-cta" onClick={onClose}>
          DONE
        </button>
      </>
    );
  } else {
    content = (
      <>
        <h2 id="promo-title" className="promo-title">Enter your code</h2>
        <p className="promo-body">
          Days are added to any Premium time you already have.
        </p>
        <form onSubmit={submit} className="promo-form" noValidate>
          <label htmlFor="promo-code" className="promo-label">Code</label>
          <input
            id="promo-code"
            className={`promo-input${error ? " is-error" : ""}`}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="XXXX-XXXX-XXXX"
            autoFocus
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!error}
            aria-describedby={error ? "promo-error" : undefined}
          />
          {error && (
            <p id="promo-error" role="alert" className="promo-error">
              {error}
            </p>
          )}
          <button type="submit" className="promo-cta" disabled={busy}>
            {busy ? "CHECKING…" : "REDEEM"}
          </button>
        </form>
      </>
    );
  }

  return createPortal(
    <div className="library-popup-scrim" onMouseDown={handleScrim}>
      <div
        className="library-popup-sheet promo-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-title"
      >
        {closeButton}
        <p className="promo-kicker">Promo code</p>
        {content}
      </div>
    </div>,
    document.body,
  );
}