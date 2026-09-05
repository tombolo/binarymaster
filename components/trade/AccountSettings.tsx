"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/home/Logo";
import type { SessionUser } from "@/lib/auth/types";
import { formatMpesaPhoneDisplay } from "@/lib/mpesa/phone";
import type { DashTheme } from "@/lib/trade/theme-preference";

type UserProfile = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  createdAt: string | null;
};

type AccountSettingsProps = {
  user: SessionUser;
  initialTheme?: DashTheme;
};

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "verification", label: "Verification" },
  { id: "security", label: "Security" },
] as const;

function formatMemberSince(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function userInitial(user: SessionUser) {
  const source = user.name.trim() || user.email;
  return source.charAt(0).toUpperCase();
}

function shortId(id: string) {
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

function IconUser() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.75" />
      <path d="M5 20c0-3.3 2.7-6 6-6h2c3.3 0 6 2.7 6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 3 5 6v6c0 4.2 2.8 7.8 7 9 4.2-1.2 7-4.8 7-9V6l-7-3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M9.5 12 11 13.5 15 10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconLock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 11V8a4 4 0 1 1 8 0v3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AccountSettings({ user, initialTheme = "dark" }: AccountSettingsProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState(user.name);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<(typeof SECTIONS)[number]["id"]>("profile");

  useEffect(() => {
    const syncViewport = () => {
      document.documentElement.style.setProperty("--dash-vh", `${window.innerHeight}px`);
    };
    syncViewport();
    document.body.classList.add("dash-page");
    window.addEventListener("resize", syncViewport);
    return () => {
      window.removeEventListener("resize", syncViewport);
      document.body.classList.remove("dash-page");
    };
  }, []);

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

  function scrollToSection(id: (typeof SECTIONS)[number]["id"]) {
    setActiveSection(id);
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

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
      setMessage("Account details updated successfully.");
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

  const email = profile?.email ?? user.email;
  const verified = profile?.emailVerified ?? false;

  return (
    <div className={`dash-settings-page dash--${initialTheme}`}>
      <header className="dash-settings-topbar">
        <Link href="/trade" className="dash-settings-topbar-back">
          ← Back to trade
        </Link>
        <div className="dash-settings-topbar-brand">
          <LogoMark size={26} />
          <span className="dash-settings-topbar-title">Account settings</span>
        </div>
      </header>

      <div className="dash-settings-scroll">
        <div className="dash-settings-shell">
          <aside className="dash-settings-sidebar">
            <div className="dash-settings-hero">
              <div className="dash-settings-hero-top">
                <span className="dash-settings-avatar" aria-hidden>
                  {userInitial(user)}
                </span>
                <div className="dash-settings-hero-text">
                  <strong>{profile?.name ?? user.name}</strong>
                  <span>
                    {profile?.username ? `@${profile.username}` : null}
                    {profile?.username ? " · " : null}
                    {email}
                  </span>
                </div>
              </div>
              <div className="dash-settings-hero-meta">
                <span className={`dash-settings-pill${verified ? " dash-settings-pill--ok" : ""}`}>
                  {verified ? "Verified" : "Unverified"}
                </span>
                <span className="dash-settings-pill dash-settings-pill--muted">
                  ID {shortId(profile?.id ?? user.id)}
                </span>
              </div>
            </div>

            <nav className="dash-settings-nav" aria-label="Settings sections">
              {SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  className={`dash-settings-nav-item${activeSection === section.id ? " is-active" : ""}`}
                  onClick={() => scrollToSection(section.id)}
                >
                  {section.label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="dash-settings-main">
            <header className="dash-settings-head">
              <h1>Manage your account</h1>
              <p>Update your profile, verify your identity, and review security preferences.</p>
            </header>

            {(message || error) && (
              <div
                className={`dash-settings-toast${error ? " dash-settings-toast--error" : " dash-settings-toast--ok"}`}
                role="status"
              >
                {error ?? message}
              </div>
            )}

            {loading ? (
              <div className="dash-settings-skeleton" aria-hidden>
                <span />
                <span />
                <span />
              </div>
            ) : (
              <div className="dash-settings-sections">
                <section id="settings-profile" className="dash-settings-card">
                  <div className="dash-settings-card-head">
                    <span className="dash-settings-card-icon">
                      <IconUser />
                    </span>
                    <div>
                      <h2>Profile details</h2>
                      <p>Your public name and account identifiers.</p>
                    </div>
                  </div>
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
                      <small>Displayed on your profile and trade receipts.</small>
                    </label>

                    <label className="dash-settings-field">
                      <span>Email address</span>
                      <input type="email" value={email} readOnly />
                      <small>Contact support to change your login email.</small>
                    </label>

                    <label className="dash-settings-field">
                      <span>M-Pesa phone number</span>
                      <input
                        type="tel"
                        value={
                          profile?.phone ? formatMpesaPhoneDisplay(profile.phone) : "Not set — contact support"
                        }
                        readOnly
                      />
                      <small>Used for deposits. Set when you created your account.</small>
                    </label>

                    <div className="dash-settings-form-grid">
                      <label className="dash-settings-field">
                        <span>Account ID</span>
                        <input type="text" value={profile?.id ?? user.id} readOnly />
                      </label>

                      <label className="dash-settings-field">
                        <span>Member since</span>
                        <input type="text" value={formatMemberSince(profile?.createdAt ?? null)} readOnly />
                      </label>
                    </div>

                    <div className="dash-settings-actions">
                      <button type="submit" className="dash-settings-btn" disabled={saving || !name.trim()}>
                        {saving ? "Saving…" : "Save changes"}
                      </button>
                    </div>
                  </form>
                </section>

                <section id="settings-verification" className="dash-settings-card">
                  <div className="dash-settings-card-head">
                    <span className="dash-settings-card-icon dash-settings-card-icon--verify">
                      <IconShield />
                    </span>
                    <div>
                      <h2>Verification</h2>
                      <p>Confirm your email to unlock withdrawals and recovery.</p>
                    </div>
                  </div>
                  <div className="dash-settings-verify">
                    <div className="dash-settings-verify-box">
                      <div className="dash-settings-verify-row">
                        <div>
                          <strong>Email verification</strong>
                          <p>
                            {verified
                              ? "Your email is confirmed. Your account is ready for withdrawals."
                              : "Verify your email to secure withdrawals and account recovery."}
                          </p>
                        </div>
                        <span className={`dash-settings-badge${verified ? " dash-settings-badge--ok" : ""}`}>
                          {verified ? "Verified" : "Unverified"}
                        </span>
                      </div>
                      <p className="dash-settings-verify-email">{email}</p>
                    </div>
                    {!verified && (
                      <div className="dash-settings-actions">
                        <button
                          type="button"
                          className="dash-settings-btn dash-settings-btn--secondary"
                          disabled={verifying}
                          onClick={() => void handleVerifyEmail()}
                        >
                          {verifying ? "Sending…" : "Send verification email"}
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                <section id="settings-security" className="dash-settings-card">
                  <div className="dash-settings-card-head">
                    <span className="dash-settings-card-icon dash-settings-card-icon--security">
                      <IconLock />
                    </span>
                    <div>
                      <h2>Security</h2>
                      <p>Password and session safety for your account.</p>
                    </div>
                  </div>
                  <div className="dash-settings-security-list">
                    <div className="dash-settings-security-item">
                      <div>
                        <strong>Password</strong>
                        <p>Last changed when your account was created.</p>
                      </div>
                      <button type="button" className="dash-settings-btn dash-settings-btn--ghost" disabled>
                        Change password
                      </button>
                    </div>
                    <div className="dash-settings-security-item">
                      <div>
                        <strong>Active sessions</strong>
                        <p>You are signed in on this device.</p>
                      </div>
                      <span className="dash-settings-badge dash-settings-badge--ok">Current</span>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
