"use client";

import Link from "next/link";

import { LogoMark, LogoText } from "@/components/home/Logo";

type AdminHeaderProps = {
  onRefresh: () => void;
  onLogout: () => void;
  loading?: boolean;
  loggingOut?: boolean;
};

export function AdminHeader({ onRefresh, onLogout, loading, loggingOut }: AdminHeaderProps) {
  return (
    <header className="admin-topbar">
      <div className="admin-topbar-inner">
        <Link href="/" className="admin-logo">
          <LogoMark size={36} className="logo-mark" />
          <div className="admin-logo-text">
            <LogoText />
            <span className="admin-logo-tag">Admin</span>
          </div>
        </Link>

        <div className="admin-topbar-meta">
          <span className="admin-ops-badge">
            <span className="admin-ops-dot" aria-hidden />
            <span className="admin-ops-label">Live</span>
          </span>
        </div>

        <div className="admin-topbar-actions">
          <button
            type="button"
            className="admin-btn admin-btn--outline admin-btn--with-spinner"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="admin-spinner admin-spinner--sm" aria-hidden />
                Refreshing…
              </>
            ) : (
              "Refresh"
            )}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--ghost admin-btn--with-spinner"
            onClick={onLogout}
            disabled={loggingOut}
          >
            {loggingOut ? (
              <>
                <span className="admin-spinner admin-spinner--sm" aria-hidden />
                Signing out…
              </>
            ) : (
              "Sign out"
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
