"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/home/Logo";
import { BRAND_NAME } from "@/lib/brand";

type NavId = "hub" | "deposit" | "withdraw" | "history" | "chat";

type MobileNavPanelProps = {
  userInitial: string;
  userName: string;
  userEmail: string;
  theme: "dark" | "light";
  activeNav: NavId;
  aiOpen: boolean;
  onClose: () => void;
  onNav: (nav: NavId) => void;
  onToggleAi: () => void;
  onToggleTheme: () => void;
};

function maskEmail(email: string) {
  const at = email.indexOf("@");
  if (at < 1) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at);
  if (local.length <= 4) return `${local[0] ?? ""}***${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-2)}${domain}`;
}

function formatGmtTimestamp(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} GMT`;
}

function IconGear() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function IconUser() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-3.3 2.7-6 6-6h4c3.3 0 6 2.7 6 6" />
    </svg>
  );
}

function IconDeposit() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function IconWithdraw() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </svg>
  );
}

function IconHistory() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconGift() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="10" width="18" height="11" rx="1" />
      <path d="M12 10V21M3 10h18M12 6c-1.5 0-2.5-1-2.5-2.5S10.5 1 12 1s2.5 1 2.5 2.5S13.5 6 12 6Zm0 0v4" />
    </svg>
  );
}

function IconHelp() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.25a2.5 2.5 0 1 1 4.2 1.85c-.85.65-1.2 1.15-1.2 2.15M12 17h.01" />
    </svg>
  );
}

export function MobileNavPanel({
  userInitial,
  userName,
  userEmail,
  theme,
  activeNav,
  aiOpen,
  onClose,
  onNav,
  onToggleAi,
  onToggleTheme,
}: MobileNavPanelProps) {
  const router = useRouter();
  const [timestamp, setTimestamp] = useState("");
  const [dateTimeIso, setDateTimeIso] = useState("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTimestamp(formatGmtTimestamp(now));
      setDateTimeIso(now.toISOString());
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const isDark = theme === "dark";

  return (
    <aside className="dash-mobile-nav-panel">
      <div className="dash-mobile-nav-topbar">
        <button type="button" className="dash-mobile-nav-close" aria-label="Close menu" onClick={onClose}>
          ×
        </button>
        <div className="dash-mobile-nav-brand">
          <LogoMark size={28} />
          <strong className="dash-mobile-nav-title">{BRAND_NAME}</strong>
        </div>
        <span className="dash-mobile-nav-locale">EN</span>
      </div>

      <div className="dash-mobile-nav-profile">
        <span className="dash-mobile-nav-avatar">{userInitial}</span>
        <div className="dash-mobile-nav-profile-text">
          <strong>{userName}</strong>
          <span>{maskEmail(userEmail)}</span>
        </div>
      </div>

      <div className="dash-mobile-nav-divider" />

      <nav className="dash-mobile-nav-links" aria-label="Main menu">
        <button
          type="button"
          className={`dash-mobile-nav-item${activeNav === "hub" ? " is-active" : ""}`}
          onClick={() => onNav("hub")}
        >
          <span className="dash-mobile-nav-icon dash-mobile-nav-icon--brand">
            <LogoMark size={16} />
          </span>
          <span className="dash-mobile-nav-label">{BRAND_NAME}</span>
        </button>

        <button
          type="button"
          className="dash-mobile-nav-item"
          onClick={() => {
            onClose();
            router.push("/trade/settings");
          }}
        >
          <span className="dash-mobile-nav-icon">
            <IconUser />
          </span>
          <span className="dash-mobile-nav-label">Account settings</span>
          <span className="dash-mobile-nav-chevron" aria-hidden>
            ›
          </span>
        </button>

        <button
          type="button"
          className={`dash-mobile-nav-item${activeNav === "deposit" ? " is-active" : ""}`}
          onClick={() => onNav("deposit")}
        >
          <span className="dash-mobile-nav-icon">
            <IconDeposit />
          </span>
          <span className="dash-mobile-nav-label">Deposit</span>
          <span className="dash-mobile-nav-chevron" aria-hidden>
            ›
          </span>
        </button>

        <button
          type="button"
          className={`dash-mobile-nav-item${activeNav === "withdraw" ? " is-active" : ""}`}
          onClick={() => onNav("withdraw")}
        >
          <span className="dash-mobile-nav-icon">
            <IconWithdraw />
          </span>
          <span className="dash-mobile-nav-label">Withdraw</span>
          <span className="dash-mobile-nav-chevron" aria-hidden>
            ›
          </span>
        </button>

        <button
          type="button"
          className={`dash-mobile-nav-item${activeNav === "history" ? " is-active" : ""}`}
          onClick={() => onNav("history")}
        >
          <span className="dash-mobile-nav-icon">
            <IconHistory />
          </span>
          <span className="dash-mobile-nav-label">History</span>
          <span className="dash-mobile-nav-chevron" aria-hidden>
            ›
          </span>
        </button>

        <button
          type="button"
          className={`dash-mobile-nav-item${aiOpen ? " is-active" : ""}`}
          onClick={() => {
            onToggleAi();
            onClose();
          }}
        >
          <span className="dash-mobile-nav-icon">
            <IconGift />
          </span>
          <span className="dash-mobile-nav-label">AI Signals</span>
          <span className="dash-mobile-nav-chevron" aria-hidden>
            ›
          </span>
        </button>
      </nav>

      <div className="dash-mobile-nav-bottom">
        <button
          type="button"
          className="dash-mobile-nav-setting"
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggleTheme();
          }}
        >
          <span className="dash-mobile-nav-icon">
            <IconGear />
          </span>
          <span className="dash-mobile-nav-setting-label">{isDark ? "Dark theme" : "Light theme"}</span>
          <span
            className={`dash-mobile-nav-toggle${isDark ? " is-on" : ""}`}
            aria-hidden
          />
        </button>

        <Link href="/#contact" className="dash-mobile-nav-item" onClick={onClose}>
          <span className="dash-mobile-nav-icon">
            <IconHelp />
          </span>
          <span className="dash-mobile-nav-label">Help Centre</span>
        </Link>
      </div>

      <footer className="dash-mobile-nav-footer">
        <time dateTime={dateTimeIso || undefined} suppressHydrationWarning>
          {timestamp || "—"}
        </time>
      </footer>
    </aside>
  );
}
