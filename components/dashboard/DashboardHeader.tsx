"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { LogoMark } from "@/components/home/Logo";
import type { DashModal, DashNotification } from "@/hooks/useDashboardUi";

type DashboardHeaderProps = {
  theme: "dark" | "light";
  soundOn: boolean;
  balance: number;
  userName: string;
  userEmail: string;
  userInitial: string;
  notifications: DashNotification[];
  notifOpen: boolean;
  accountOpen: boolean;
  profileOpen: boolean;
  aiOpen: boolean;
  mobileNavOpen: boolean;
  activeNav: "hub" | "deposit" | "withdraw" | "history" | "chat";
  onNav: (nav: DashboardHeaderProps["activeNav"]) => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onToggleNotif: () => void;
  onClearNotifications: () => void;
  onToggleAccount: () => void;
  onToggleProfile: () => void;
  onToggleAi: () => void;
  onToggleMobileNav: () => void;
  onCloseMobileNav: () => void;
  onOpenModal: (modal: DashModal) => void;
};

function formatMoney(value: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function DashboardHeader({
  theme,
  soundOn,
  balance,
  userName,
  userEmail,
  userInitial,
  notifications,
  notifOpen,
  accountOpen,
  profileOpen,
  aiOpen,
  mobileNavOpen,
  activeNav,
  onNav,
  onToggleTheme,
  onToggleSound,
  onToggleNotif,
  onClearNotifications,
  onToggleAccount,
  onToggleProfile,
  onToggleAi,
  onToggleMobileNav,
  onCloseMobileNav,
  onOpenModal,
}: DashboardHeaderProps) {
  const router = useRouter();
  const accountRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen && !notifOpen && !profileOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (accountOpen && !accountRef.current?.contains(target)) onToggleAccount();
      if (notifOpen && !notifRef.current?.contains(target)) onToggleNotif();
      if (
        profileOpen &&
        !profileRef.current?.contains(target) &&
        !profileMenuRef.current?.contains(target)
      ) {
        onToggleProfile();
      }
    };

    const timer = window.setTimeout(() => {
      document.addEventListener("click", handleOutsideClick, true);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", handleOutsideClick, true);
    };
  }, [accountOpen, notifOpen, profileOpen, onToggleAccount, onToggleNotif, onToggleProfile]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobileNav();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileNavOpen, onCloseMobileNav]);

  async function handleSignOut() {
    onToggleProfile();
    onCloseMobileNav();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function handleNavClick(nav: DashboardHeaderProps["activeNav"], action?: () => void) {
    onNav(nav);
    action?.();
    onCloseMobileNav();
  }

  return (
    <>
      <header className="dash-header">
        <div className="dash-header-left">
          <button
            type="button"
            className="dash-mobile-menu-btn"
            aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileNavOpen}
            onClick={onToggleMobileNav}
          >
            <span className="dash-mobile-menu-bar" />
            <span className="dash-mobile-menu-bar" />
            <span className="dash-mobile-menu-bar" />
          </button>

          <Link href="/dashboard" className="dash-logo-symbol" aria-label="Pass Trades">
            <LogoMark size={34} />
          </Link>

          <span className="dash-header-balance-mobile">
            $ {formatMoney(balance)}
          </span>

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
          <div className="dash-header-dropdown dash-header-dropdown--desktop" ref={accountRef}>
            <button type="button" className="dash-account-select" onClick={onToggleAccount}>
              <span className="dash-account-badge">PT</span>
              <span className="dash-account-label">Demo USD</span>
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
            className={`dash-pill-btn dash-pill-btn--ai dash-header-extra${aiOpen ? " is-active" : ""}`}
            onClick={onToggleAi}
          >
            AI
          </button>

          <button
            type="button"
            className={`dash-icon-btn dash-header-extra${soundOn ? "" : " is-muted"}`}
            aria-label={soundOn ? "Mute sounds" : "Unmute sounds"}
            aria-pressed={soundOn}
            onClick={onToggleSound}
          >
            {soundOn ? "🔊" : "🔇"}
          </button>

          <button
            type="button"
            className="dash-icon-btn dash-header-extra"
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            onClick={onToggleTheme}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>

          <span className="dash-balance dash-header-extra">$ {formatMoney(balance)}</span>

          <button
            type="button"
            className="dash-deposit-btn"
            onClick={() => onOpenModal("deposit")}
          >
            <span className="dash-deposit-btn-text">Deposit</span>
            <span className="dash-deposit-btn-icon" aria-hidden>
              +
            </span>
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
              <div className="dash-header-menu dash-header-menu--wide dash-notif-menu">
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

          <div className="dash-header-dropdown dash-header-dropdown--profile" ref={profileRef}>
            <button
              type="button"
              className={`dash-profile-trigger${profileOpen ? " is-open" : ""}`}
              aria-label="Account menu"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onToggleProfile();
              }}
            >
              <span className="dash-profile-avatar" aria-hidden>
                {userInitial}
              </span>
              <span className="dash-profile-meta">
                <span className="dash-profile-name">{userName}</span>
                <span className="dash-profile-role">Demo account</span>
              </span>
              <span className="dash-profile-chevron" aria-hidden>
                ▾
              </span>
            </button>
            {profileOpen &&
              typeof document !== "undefined" &&
              createPortal(
                <div
                  ref={profileMenuRef}
                  className="dash-header-menu dash-profile-menu dash-profile-menu--portal"
                  role="menu"
                >
                  <div className="dash-profile-menu-head">
                    <span className="dash-profile-avatar dash-profile-avatar--lg">{userInitial}</span>
                    <div className="dash-profile-menu-user">
                      <strong>{userName}</strong>
                      <span>{userEmail}</span>
                      <span className="dash-profile-menu-tag">Demo USD</span>
                    </div>
                  </div>
                  <div className="dash-profile-menu-balance">
                    <span>Balance</span>
                    <strong>$ {formatMoney(balance)}</strong>
                  </div>
                  <div className="dash-profile-menu-divider" />
                  <button type="button" className="dash-profile-menu-item" role="menuitem">
                    <span className="dash-profile-menu-icon" aria-hidden>
                      ⚙
                    </span>
                    Profile settings
                  </button>
                  <button type="button" className="dash-profile-menu-item" role="menuitem">
                    <span className="dash-profile-menu-icon" aria-hidden>
                      🛡
                    </span>
                    Security
                  </button>
                  <div className="dash-profile-menu-divider" />
                  <button
                    type="button"
                    className="dash-profile-menu-item dash-profile-menu-item--danger"
                    role="menuitem"
                    onClick={handleSignOut}
                  >
                    <span className="dash-profile-menu-icon" aria-hidden>
                      ⎋
                    </span>
                    Sign out
                  </button>
                </div>,
                document.body,
              )}
          </div>
        </div>
      </header>

      <div
        className={`dash-mobile-nav${mobileNavOpen ? " is-open" : ""}`}
        aria-hidden={!mobileNavOpen}
      >
        <button
          type="button"
          className="dash-mobile-nav-backdrop"
          aria-label="Close menu"
          tabIndex={mobileNavOpen ? 0 : -1}
          onClick={onCloseMobileNav}
        />
        <aside className="dash-mobile-nav-panel">
          <div className="dash-mobile-nav-head">
            <span className="dash-user-badge">{userInitial}</span>
            <div>
              <strong>Pass Trades</strong>
              <span className="dash-mobile-nav-balance">$ {formatMoney(balance)}</span>
            </div>
          </div>

          <nav className="dash-mobile-nav-links">
            <button
              type="button"
              className={`dash-mobile-nav-item${activeNav === "hub" ? " is-active" : ""}`}
              onClick={() => handleNavClick("hub")}
            >
              <span aria-hidden>⌂</span> Trader&apos;s Hub
            </button>
            <button
              type="button"
              className={`dash-mobile-nav-item${activeNav === "deposit" ? " is-active" : ""}`}
              onClick={() => handleNavClick("deposit", () => onOpenModal("deposit"))}
            >
              <span aria-hidden>↓</span> Deposit
            </button>
            <button
              type="button"
              className={`dash-mobile-nav-item${activeNav === "withdraw" ? " is-active" : ""}`}
              onClick={() => handleNavClick("withdraw", () => onOpenModal("withdraw"))}
            >
              <span aria-hidden>↑</span> Withdraw
            </button>
            <button
              type="button"
              className={`dash-mobile-nav-item${activeNav === "history" ? " is-active" : ""}`}
              onClick={() => handleNavClick("history")}
            >
              <span aria-hidden>🕐</span> History
            </button>
            <button
              type="button"
              className={`dash-mobile-nav-item${activeNav === "chat" ? " is-active" : ""}`}
              onClick={() => handleNavClick("chat", onToggleAi)}
            >
              <span aria-hidden>💬</span> AI Chat
            </button>
          </nav>

          <div className="dash-mobile-nav-actions">
            <button type="button" className="dash-mobile-nav-action" onClick={onToggleTheme}>
              {theme === "dark" ? "☀ Light theme" : "☾ Dark theme"}
            </button>
            <button type="button" className="dash-mobile-nav-action" onClick={onToggleSound}>
              {soundOn ? "🔊 Sound on" : "🔇 Sound off"}
            </button>
            <button type="button" className="dash-mobile-nav-action" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
