"use client";

import { DEMO_ACCOUNTS } from "@/lib/auth/demo-accounts";

type DemoAccountCardsProps = {
  loading: boolean;
  onSelect: (email: string, password: string) => void;
};

export function DemoAccountCards({ loading, onSelect }: DemoAccountCardsProps) {
  return (
    <div className="auth-demo-cards">
      <p className="auth-demo-label">Quick demo access</p>
      <div className="auth-demo-grid">
        {DEMO_ACCOUNTS.map((account) => (
          <button
            key={account.id}
            type="button"
            className="auth-demo-card"
            disabled={loading}
            onClick={() => onSelect(account.email, account.password)}
          >
            <span className="auth-demo-card-top">
              <strong>{account.label}</strong>
              <span className="auth-demo-badge">{account.badge}</span>
            </span>
            <span className="auth-demo-card-email">{account.email}</span>
            <span className="auth-demo-card-desc">{account.description}</span>
            <span className="auth-demo-card-cta">Sign in →</span>
          </button>
        ))}
      </div>
    </div>
  );
}
