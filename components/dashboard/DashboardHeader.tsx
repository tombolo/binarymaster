"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LogoMark } from "@/components/home/Logo";
import type { DashModal, DashNotification } from "@/hooks/useDashboardUi";

type DashboardHeaderProps = {
  theme: "dark" | "light";
  soundOn: boolean;
  balance: number;
  userInitial: string;
  notifications: DashNotification[];
  notifOpen: boolean;
  accountOpen: boolean;
  profileOpen: boolean;
  aiOpen: boolean;
  activeNav: "hub" | "deposit" | "withdraw" | "history" | "chat";
  onNav: (nav: DashboardHeaderProps["activeNav"]) => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onToggleNotif: () => void;
  onClearNotifications: () => void;
  onToggleAccount: () => void;
  onToggleProfile: () => void;
  onToggleAi: () => void;
  onOpenModal: (modal: DashModal) => void;
};

function formatMoney(value: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function DashboardHeader({
  theme,
  soundOn,
  balance,
  userInitial,
  notifications,
  notifOpen,
  accountOpen,
  profileOpen,
  aiOpen,
  activeNav,
  onNav,
  onToggleTheme,
  onToggleSound,
  onToggleNotif,
  onClearNotifications,
  onToggleAccount,
  onToggleProfile,
  onToggleAi,
  onOpenModal,
}: DashboardHeaderProps) {
  const router = useRouter();
  const accountRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (accountOpen && !accountRef.current?.contains(target)) onToggleAccount();
      if (notifOpen && !notifRef.current?.contains(target)) onToggleNotif();
      if (profileOpen && !profileRef.current?.contains(target)) onToggleProfile();
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [accountOpen, notifOpen, profileOpen, onToggleAccount, onToggleNotif, onToggleProfile]);

  async function handleSignOut() {
    onToggleProfile();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="dash-header">
      <div className="dash-header-left">
        <Link href="/dashboard" className="dash-logo-symbol" aria-label="Pass Trades">
          <LogoMark size={34} />
        </Link>
        <nav className="dash-nav" aria-label="Dashboard">
          <Link
            href="/dashboard"
            className={`dash-nav-item${activeNav === "hub" ? " dash-nav-item--active" : ""}`}
            onClick={() => onNav("hub")}
          >
            <span className="dash-nav-icon" aria-hidden>
              ⌂
            </span>
            Trader&apos;s Hub
          </Link>
          <button
            type="button"
            className={`dash-nav-item${activeNav === "deposit" ? " dash-nav-item--active" : ""}`}
            onClick={() => {
              onNav("deposit");
              onOpenModal("deposit");
            }}
          >
            <span className="dash-nav-icon" aria-hidden>
              ↓
            </span>
            Deposit
          </button>
          <button
            type="button"
            className={`dash-nav-item${activeNav === "withdraw" ? " dash-nav-item--active" : ""}`}
            onClick={() => {
              onNav("withdraw");
              onOpenModal("withdraw");
            }}
          >
            <span className="dash-nav-icon" aria-hidden>
              ↑
            </span>
            Withdraw
          </button>
          <button
            type="button"
            className={`dash-nav-item${activeNav === "history" ? " dash-nav-item--active" : ""}`}
            onClick={() => onNav("history")}
          >
            <span className="dash-nav-icon" aria-hidden>
              🕐
            </span>
            History
          </button>
          <button
            type="button"
            className={`dash-nav-item${activeNav === "chat" ? " dash-nav-item--active" : ""}`}
            onClick={() => onNav("chat")}
          >
            <span className="dash-nav-icon" aria-hidden>
              💬
            </span>
            Chat
          </button>
        </nav>
      </div>

      <div className="dash-header-right">
        <div className="dash-header-dropdown" ref={accountRef}>
          <button type="button" className="dash-account-select" onClick={onToggleAccount}>
            <span className="dash-account-badge">PT</span>
            Demo USD
            <span className="dash-chevron" aria-hidden>
              ▾
            </span>
          </button>
          {accountOpen && (
            <div className="dash-header-menu">
              <button type="button" className="dash-header-menu-item is-active">
                Demo USD
              </button>
              <button type="button" className="dash-header-menu-item" disabled>
                Real USD (connect Deriv)
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`dash-pill-btn dash-pill-btn--ai${aiOpen ? " is-active" : ""}`}
          onClick={onToggleAi}
        >
          AI
        </button>

        <button
          type="button"
          className={`dash-icon-btn${soundOn ? "" : " is-muted"}`}
          aria-label={soundOn ? "Mute sounds" : "Unmute sounds"}
          aria-pressed={soundOn}
          onClick={onToggleSound}
        >
          {soundOn ? "🔊" : "🔇"}
        </button>

        <button
          type="button"
          className="dash-icon-btn"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={onToggleTheme}
        >
          {theme === "dark" ? "☀" : "☾"}
        </button>

        <span className="dash-user-badge">{userInitial}</span>
        <span className="dash-balance">$ {formatMoney(balance)}</span>

        <button type="button" className="dash-deposit-btn" onClick={() => onOpenModal("deposit")}>
          Deposit
        </button>

        <div className="dash-header-dropdown" ref={notifRef}>
          <button
            type="button"
            className={`dash-icon-btn${notifOpen ? " is-active" : ""}`}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            onClick={onToggleNotif}
          >
            🔔
            {notifications.length > 0 && (
              <span className="dash-badge-dot">{Math.min(notifications.length, 9)}</span>
            )}
          </button>
          {notifOpen && (
            <div className="dash-header-menu dash-header-menu--wide">
              <div className="dash-header-menu-head">
                <strong>Notifications</strong>
                {notifications.length > 0 && (
                  <button type="button" className="dash-link-btn" onClick={onClearNotifications}>
                    Clear
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="dash-header-menu-empty">No notifications</p>
              ) : (
                notifications.map((item) => (
                  <div key={item.id} className="dash-notif-item">
                    <strong>{item.title}</strong>
                    <span>{item.message}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="dash-header-dropdown" ref={profileRef}>
          <button
            type="button"
            className={`dash-icon-btn dash-icon-btn--avatar${profileOpen ? " is-active" : ""}`}
            aria-label="Profile"
            aria-expanded={profileOpen}
            onClick={onToggleProfile}
          >
            👤
          </button>
          {profileOpen && (
            <div className="dash-header-menu">
              <button type="button" className="dash-header-menu-item">
                Profile settings
              </button>
              <button type="button" className="dash-header-menu-item">
                Security
              </button>
              <button type="button" className="dash-header-menu-item" onClick={handleSignOut}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
