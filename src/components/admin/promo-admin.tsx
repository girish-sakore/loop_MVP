"use client";

import { useState, type FormEvent } from "react";
import { s } from "@/components/admin/ui";
import { formatCode } from "@/lib/promo-code";

export type AdminPromo = {
  id: string;
  code: string;
  grantDays: number;
  maxRedemptions: number | null;
  redeemedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  note: string | null;
  createdAt: string;
};

type FormState = {
  grantDays: string;
  maxRedemptions: string;
  expiresAt: string;
  note: string;
};

const EMPTY_FORM: FormState = {
  grantDays: "30",
  maxRedemptions: "",
  expiresAt: "",
  note: "",
};

const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "Never";

const codeStyle: React.CSSProperties = {
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontWeight: 700,
  letterSpacing: "0.06em",
  whiteSpace: "nowrap",
};

export default function PromoAdmin({ initial }: { initial: AdminPromo[] }) {
  const [codes, setCodes] = useState<AdminPromo[]>(initial);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setCreated(null);

    try {
      const res = await fetch("/api/admin/promo-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grantDays: Number(form.grantDays),
          maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : null,
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
          note: form.note.trim() || null,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.promo) {
        setError(data?.error ?? "Could not create code.");
        return;
      }

      const p = data.promo;
      const row: AdminPromo = {
        id: p.id,
        code: p.code,
        grantDays: p.grantDays,
        maxRedemptions: p.maxRedemptions,
        redeemedCount: p.redeemedCount,
        expiresAt: p.expiresAt,
        isActive: p.isActive,
        note: p.note,
        createdAt: p.createdAt,
      };
      setCodes((list) => [row, ...list]);
      setCreated(formatCode(p.code));
      setForm(EMPTY_FORM);
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(promo: AdminPromo) {
    setPendingId(promo.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/promo-codes/${promo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !promo.isActive }),
      });
      if (!res.ok) {
        setError("Could not update the code.");
        return;
      }
      setCodes((list) =>
        list.map((c) => (c.id === promo.id ? { ...c, isActive: !c.isActive } : c)),
      );
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setPendingId(null);
    }
  }

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(formatCode(code));
    } catch {
      /* clipboard unavailable; the code is still visible in the table */
    }
  }

  return (
    <>
      <section className="card paper" style={s.panel}>
        <h2 style={s.h2}>New promo code</h2>

        <form onSubmit={handleCreate}>
          <div style={s.grid}>
            <label style={s.label}>
              Days of Premium
              <input
                type="number"
                min={1}
                max={365}
                required
                style={s.input}
                value={form.grantDays}
                onChange={(e) => update("grantDays", e.target.value)}
              />
            </label>

            <label style={s.label}>
              Max redemptions
              <input
                type="number"
                min={1}
                placeholder="Unlimited"
                style={s.input}
                value={form.maxRedemptions}
                onChange={(e) => update("maxRedemptions", e.target.value)}
              />
            </label>

            <label style={s.label}>
              Expires
              <input
                type="datetime-local"
                style={s.input}
                value={form.expiresAt}
                onChange={(e) => update("expiresAt", e.target.value)}
              />
            </label>

            <label style={s.label}>
              Note (internal)
              <input
                maxLength={200}
                style={s.input}
                value={form.note}
                onChange={(e) => update("note", e.target.value)}
              />
            </label>
          </div>

          <div style={{ ...s.row, marginTop: 14 }}>
            <button type="submit" style={s.primary} disabled={creating}>
              {creating ? "Creating…" : "Create code"}
            </button>
            <span style={s.muted}>
              Codes are random and shown once here. The table below lists them all.
            </span>
          </div>
        </form>

        {created && (
          <div
            role="status"
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 8,
              background: "#e6f4ea",
              color: "#0b5d2a",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span>
              New code: <span style={{ ...codeStyle, fontSize: 18 }}>{created}</span>
            </span>
            <button type="button" style={s.btn} onClick={() => handleCopy(created.replace(/-/g, ""))}>
              Copy
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            style={{
              marginTop: 14,
              padding: 10,
              borderRadius: 8,
              background: "#fdecea",
              color: "#7a1710",
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}
      </section>

      <section className="card paper" style={s.panel}>
        <h2 style={s.h2}>Codes</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
            <thead>
              <tr>
                <th style={s.th}>Code</th>
                <th style={s.th}>Days</th>
                <th style={s.th}>Used</th>
                <th style={s.th}>Expires</th>
                <th style={s.th}>Note</th>
                <th style={s.th}>Status</th>
                <th style={s.th} />
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.id}>
                  <td style={s.td}>
                    <span style={codeStyle}>{formatCode(c.code)}</span>
                  </td>
                  <td style={s.td}>{c.grantDays}</td>
                  <td style={s.td}>
                    {c.redeemedCount} / {c.maxRedemptions ?? "∞"}
                  </td>
                  <td style={s.td}>{fmtDate(c.expiresAt)}</td>
                  <td style={s.td}>{c.note ?? <span style={s.muted}>—</span>}</td>
                  <td style={s.td}>
                    <span style={{ fontWeight: 700, color: c.isActive ? "#0b5d2a" : "#7a1710" }}>
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td style={{ ...s.td, textAlign: "right", whiteSpace: "nowrap" }}>
                    <button
                      type="button"
                      style={c.isActive ? s.danger : s.btn}
                      disabled={pendingId === c.id}
                      onClick={() => handleToggle(c)}
                    >
                      {pendingId === c.id ? "…" : c.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
              {codes.length === 0 && (
                <tr>
                  <td style={s.td} colSpan={7}>
                    No promo codes yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}