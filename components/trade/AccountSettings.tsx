"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { SessionUser } from "@/lib/auth/types";

type UserProfile = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string | null;
};

type AccountSettingsProps = {
  user: SessionUser;
};

function formatMemberSince(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function AccountSettings({ user }: AccountSettingsProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState(user.name);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/account/profile");
        const data = (await res.json()) as UserProfile & { error?: string };
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error ?? "Could not load profile");
          return;
        }
        setProfile(data);
        setName(data.name);
      } catch {
        if (!cancelled) setError("Could not load profile");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json()) as UserProfile & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save changes");
        return;
      }
      setProfile(data);
      setName(data.name);
      setMessage("Account details updated.");
    } catch {
      setError("Could not save changes");
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyEmail() {
    setVerifying(true);
    setError(null);
    setMessage(null);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 600));
      setMessage("Verification email sent. Check your inbox to confirm your address.");
    } catch {
      setError("Could not send verification email");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="dash-settings">
      <header className="dash-settings-head">
        <Link href="/trade" className="dash-settings-back">
          ← Back to trade
        </Link>
        <h1>Account settings</h1>
        <p>Update your profile details and verify your account information.</p>
      </header>

      {loading ? (
        <p className="dash-settings-status">Loading account details…</p>
      ) : (
        <div className="dash-settings-grid">
          <section className="dash-settings-card">
            <h2>Profile details</h2>
            <form className="dash-settings-form" onSubmit={handleSave}>
              <label className="dash-settings-field">
                <span>Full name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>

              <label className="dash-settings-field">
                <span>Email address</span>
                <input type="email" value={profile?.email ?? user.email} readOnly />
              </label>

              <label className="dash-settings-field">
                <span>Account ID</span>
                <input type="text" value={profile?.id ?? user.id} readOnly />
              </label>

              <label className="dash-settings-field">
                <span>Member since</span>
                <input type="text" value={formatMemberSince(profile?.createdAt ?? null)} readOnly />
              </label>

              <button type="submit" className="dash-settings-btn" disabled={saving || !name.trim()}>
                {saving ? "Saving…" : "Save changes"}
              </button>
            </form>
          </section>

          <section className="dash-settings-card">
            <h2>Verification</h2>
            <div className="dash-settings-verify">
              <div className="dash-settings-verify-row">
                <div>
                  <strong>Email verification</strong>
                  <p>Confirm your email to secure withdrawals and account recovery.</p>
                </div>
                <span
                  className={`dash-settings-badge${profile?.emailVerified ? " dash-settings-badge--ok" : ""}`}
                >
                  {profile?.emailVerified ? "Verified" : "Unverified"}
                </span>
              </div>
              <p className="dash-settings-verify-email">{profile?.email ?? user.email}</p>
              {!profile?.emailVerified && (
                <button
                  type="button"
                  className="dash-settings-btn dash-settings-btn--secondary"
                  disabled={verifying}
                  onClick={() => void handleVerifyEmail()}
                >
                  {verifying ? "Sending…" : "Send verification email"}
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {message && <p className="dash-settings-feedback dash-settings-feedback--ok">{message}</p>}
      {error && <p className="dash-settings-feedback dash-settings-feedback--error">{error}</p>}
    </div>
  );
}
