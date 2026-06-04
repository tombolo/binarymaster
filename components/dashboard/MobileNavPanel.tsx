"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/home/Logo";
import type { DashModal } from "@/hooks/useDashboardUi";
import type { AccountType } from "@/lib/account/types";

type NavId = "hub" | "deposit" | "withdraw" | "history" | "chat";

type MobileNavPanelProps = {
  userInitial: string;
  userName: string;
  userEmail: string;
  theme: "dark" | "light";
  accountType: AccountType;
  demoBalance: number;
  realBalance: number;
  activeNav: NavId;
  onClose: () => void;
  onNav: (nav: NavId, action?: () => void) => void;
  onToggleTheme: () => void;
  onOpenModal: (modal: DashModal) => void;
  onOpenAccountMenu: () => void;
  onSelectAccount: (type: AccountType) => void;
  onToggleAi: () => void;
};

function formatMoney(value: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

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

function IconMoon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M20 14.5A7.5 7.5 0 0 1 9.5 4 6 6 0 1 0 20 14.5Z" />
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
  accountType,
  demoBalance,
  realBalance,
  activeNav,
  onClose,
  onNav,
  onToggleTheme,
  onOpenModal,
  onOpenAccountMenu,
  onSelectAccount,
  onToggleAi,
}: MobileNavPanelProps) {
  const [timestamp, setTimestamp] = useState("");
  const [dateTimeIso, setDateTimeIso] = useState("");
  const [accountsOpen, setAccountsOpen] = useState(false);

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
        <strong className="dash-mobile-nav-title">Menu</strong>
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
        <button type="button" className="dash-mobile-nav-item" onClick={() => onNav("hub")}>
          <span className="dash-mobile-nav-icon dash-mobile-nav-icon--brand">
            <LogoMark size={16} />
          </span>
          <span className="dash-mobile-nav-label">Pass Trades</span>
        </button>

        <button
          type="button"
          className={`dash-mobile-nav-item${accountsOpen ? " is-active" : ""}`}
          aria-expanded={accountsOpen}
          onClick={() => setAccountsOpen((open) => !open)}
        >
          <span className="dash-mobile-nav-icon">
            <IconGear />
          </span>
          <span className="dash-mobile-nav-label">Account settings</span>
          <span className="dash-mobile-nav-chevron" aria-hidden>
            {accountsOpen ? "▴" : "▾"}
          </span>
        </button>

        {accountsOpen && (
          <div className="dash-mobile-nav-accounts" role="group" aria-label="Switch account">
            <button
              type="button"
              className={`dash-mobile-nav-account${accountType === "demo" ? " is-active" : ""}`}
              onClick={() => onSelectAccount("demo")}
            >
              <span className="dash-mobile-nav-account-label">Demo USD</span>
              <strong>$ {formatMoney(demoBalance)}</strong>
            </button>
            <button
              type="button"
              className={`dash-mobile-nav-account${accountType === "real" ? " is-active" : ""}`}
              onClick={() => onSelectAccount("real")}
            >
              <span className="dash-mobile-nav-account-label">Real USD</span>
              <strong>$ {formatMoney(realBalance)}</strong>
            </button>
            <button type="button" className="dash-mobile-nav-account-link" onClick={onOpenAccountMenu}>
              More account options
            </button>
          </div>
        )}

        <button
          type="button"
          className={`dash-mobile-nav-item${activeNav === "deposit" ? " is-active" : ""}`}
          onClick={() => onNav("deposit", () => onOpenModal("deposit"))}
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
          onClick={() => onNav("withdraw", () => onOpenModal("withdraw"))}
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
          className={`dash-mobile-nav-item${activeNav === "chat" ? " is-active" : ""}`}
          onClick={onToggleAi}
        >
          <span className="dash-mobile-nav-icon">
            <IconGift />
          </span>
          <span className="dash-mobile-nav-label">AI Assistant</span>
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
            <IconMoon />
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
