"use client";

import { useEffect, useState, type FormEvent } from "react";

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
    alwaysWin: boolean;
    password?: string;
  }) => Promise<void>;
};

export function AdminUserDrawer({ user, busy, onClose, onSave }: AdminUserDrawerProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [realBalance, setRealBalance] = useState(String(user.realBalance));
  const [demoBalance, setDemoBalance] = useState(String(user.demoBalance));
  const [alwaysWin, setAlwaysWin] = useState(user.alwaysWin);
  const [password, setPassword] = useState("");

  useEffect(() => {
    setName(user.name);
    setUsername(user.username ?? "");
    setEmail(user.email);
    setPhone(user.phone ?? "");
    setRealBalance(String(user.realBalance));
    setDemoBalance(String(user.demoBalance));
    setAlwaysWin(user.alwaysWin);
    setPassword("");
  }, [user]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const real = Number(realBalance);
    const demo = Number(demoBalance);
    if (!Number.isFinite(real) || !Number.isFinite(demo)) return;

    await onSave({
      name: name.trim(),
      email: email.trim(),
      username: username.trim(),
      phone: phone.trim(),
      realBalance: real,
      demoBalance: demo,
      alwaysWin,
      ...(password.trim() ? { password: password.trim() } : {}),
    });
  }

  return (
    <div className="admin-drawer-root" role="presentation">
      <button type="button" className="admin-drawer-backdrop" aria-label="Close" onClick={onClose} />
      <aside
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-user-drawer-title"
      >
        <div className="admin-drawer-head">
          <div>
            <p className="admin-drawer-eyebrow">User</p>
            <h2 id="admin-user-drawer-title">{user.name}</h2>
            <p className="admin-muted">{user.email}</p>
          </div>
          <button type="button" className="admin-btn admin-btn--ghost" onClick={onClose} disabled={busy}>
            Close
          </button>
        </div>

        <form className="admin-drawer-body" onSubmit={(event) => void handleSubmit(event)}>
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
            <label className="admin-flag admin-flag--block">
              <input
                type="checkbox"
                checked={alwaysWin}
                disabled={busy}
                onChange={(e) => setAlwaysWin(e.target.checked)}
              />
              <span>
                <strong>Never lose</strong>
                <em>Trades resolve as wins (no house win-cap)</em>
              </span>
            </label>
          </section>

          <div className="admin-drawer-actions">
            <button type="button" className="admin-btn admin-btn--ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="admin-btn admin-btn--outline" disabled={busy}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
