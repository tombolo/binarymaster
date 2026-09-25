"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import type { AdminUserRow } from "@/lib/admin/queries";

type AdminUserDrawerProps = {
  user: AdminUserRow;
  busy: boolean;
  onClose: () => void;
  onSave: (patch: {
    name: string;
    email: string;
    username: string;
    phone: string;
    realBalance: number;
    demoBalance: number;
    winRatePercent: number;
    password?: string;
  }) => Promise<void>;
};

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function formatJoined(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function AdminUserDrawer({ user, busy, onClose, onSave }: AdminUserDrawerProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [realBalance, setRealBalance] = useState(String(user.realBalance));
  const [demoBalance, setDemoBalance] = useState(String(user.demoBalance));
  const [winRatePercent, setWinRatePercent] = useState(String(user.winRatePercent ?? 0));
  const [password, setPassword] = useState("");

  const initials = useMemo(() => initialsFromName(user.name), [user.name]);

  useEffect(() => {
    setName(user.name);
    setUsername(user.username ?? "");
    setEmail(user.email);
    setPhone(user.phone ?? "");
    setRealBalance(String(user.realBalance));
    setDemoBalance(String(user.demoBalance));
    setWinRatePercent(String(user.winRatePercent ?? 0));
    setPassword("");
  }, [user]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const real = Number(realBalance);
    const demo = Number(demoBalance);
    const winRate = Number(winRatePercent);
    if (!Number.isFinite(real) || !Number.isFinite(demo) || !Number.isFinite(winRate)) return;

    await onSave({
      name: name.trim(),
      email: email.trim(),
      username: username.trim(),
      phone: phone.trim(),
      realBalance: real,
      demoBalance: demo,
      winRatePercent: Math.min(100, Math.max(0, Math.round(winRate))),
      ...(password.trim() ? { password: password.trim() } : {}),
    });
  }

  return (
    <div className="admin-drawer-root" role="presentation">
      <button
        type="button"
        className="admin-drawer-backdrop"
        aria-label="Close"
        onClick={onClose}
        disabled={busy}
      />
      <aside
        className={`admin-drawer${busy ? " admin-drawer--busy" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-user-drawer-title"
        aria-busy={busy}
      >
        <div className="admin-drawer-banner">
          <div className="admin-drawer-banner-glow" aria-hidden />
          <div className="admin-drawer-banner-top">
            <div className="admin-drawer-avatar" aria-hidden>
              {initials}
            </div>
            <div className="admin-drawer-banner-copy">
              <p className="admin-drawer-eyebrow">Edit account</p>
              <h2 id="admin-user-drawer-title">{user.name}</h2>
              <p className="admin-drawer-email">{user.email}</p>
            </div>
            <button
              type="button"
              className="admin-drawer-close"
              onClick={onClose}
              disabled={busy}
              aria-label="Close"
            >
              <span aria-hidden>×</span>
            </button>
          </div>
          <div className="admin-drawer-meta">
            {user.username ? (
              <span className="admin-drawer-chip">@{user.username}</span>
            ) : (
              <span className="admin-drawer-chip admin-drawer-chip--muted">No username</span>
            )}
            <span className="admin-drawer-chip">Joined {formatJoined(user.createdAt)}</span>
            {user.winRatePercent > 0 ? (
              <span className="admin-drawer-chip admin-drawer-chip--win">
                Win rate {user.winRatePercent}%
              </span>
            ) : null}
          </div>
          <div className="admin-drawer-balance-strip">
            <div>
              <span>Real</span>
              <strong>${user.realBalance.toFixed(2)}</strong>
            </div>
            <div>
              <span>Demo</span>
              <strong>${user.demoBalance.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        <form className="admin-drawer-body" onSubmit={(event) => void handleSubmit(event)}>
          {busy ? (
            <div className="admin-drawer-saving" role="status" aria-live="polite">
              <span className="admin-spinner admin-spinner--lg" aria-hidden />
              <span>Saving changes…</span>
            </div>
          ) : null}

          <section className="admin-drawer-section">
            <h3>Account details</h3>
            <label className="admin-field">
              <span>Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required disabled={busy} />
            </label>
            <label className="admin-field">
              <span>Username</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
                placeholder="unique_username"
                minLength={3}
                maxLength={20}
                required
                disabled={busy}
              />
            </label>
            <label className="admin-field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
              />
            </label>
            <label className="admin-field">
              <span>Phone</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712345678"
                disabled={busy}
              />
            </label>
            <label className="admin-field">
              <span>New password (optional)</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep current"
                minLength={8}
                disabled={busy}
                autoComplete="new-password"
              />
            </label>
          </section>

          <section className="admin-drawer-section">
            <h3>Balances</h3>
            <div className="admin-field-row">
              <label className="admin-field">
                <span>Real (USD)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={realBalance}
                  onChange={(e) => setRealBalance(e.target.value)}
                  disabled={busy}
                />
              </label>
              <label className="admin-field">
                <span>Demo (USD)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={demoBalance}
                  onChange={(e) => setDemoBalance(e.target.value)}
                  disabled={busy}
                />
              </label>
            </div>
          </section>

          <section className="admin-drawer-section">
            <h3>Trading flags</h3>
            <label className="admin-field">
              <span>Win rate (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={winRatePercent}
                onChange={(e) => setWinRatePercent(e.target.value)}
                disabled={busy}
              />
              <small className="admin-field-hint">
                0 = standard house edge. Example: 85 ≈ wins 85% of trades (loses ~15%).
              </small>
            </label>
          </section>

          <div className="admin-drawer-actions">
            <button type="button" className="admin-btn admin-btn--ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="admin-btn admin-btn--outline admin-btn--with-spinner" disabled={busy}>
              {busy ? (
                <>
                  <span className="admin-spinner admin-spinner--sm" aria-hidden />
                  Saving…
                </>
              ) : (
                "Save changes"
              )}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
