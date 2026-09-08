import Link from "next/link";
import { LogoMark, LogoText } from "@/components/home/Logo";
import { BRAND_NAME } from "@/lib/brand";

type AuthShellProps = {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
};

export function AuthShell({ children, title, subtitle, badge = "Secure access" }: AuthShellProps) {
  return (
    <div className="auth-page">
      <div className="auth-grid-bg" aria-hidden />
      <div className="auth-glow auth-glow--left" aria-hidden />
      <div className="auth-glow auth-glow--right" aria-hidden />

      <aside className="auth-brand">
        <Link href="/" className="auth-brand-logo">
          <LogoMark size={44} />
          <LogoText />
        </Link>

        {badge && (
          <div className="auth-brand-badge">
            <span className="auth-live-dot" />
            {badge}
          </div>
        )}

        <h2 className="auth-brand-title">
          Trade smarter with <em>{BRAND_NAME}</em>
        </h2>
        <p className="auth-brand-text">
          Real-time volatility markets, digit analysis, and a polished trading workspace — all in one
          trade platform.
        </p>

        <ul className="auth-brand-features">
          <li>
            <span className="auth-feature-icon">⚡</span>
            Live Deriv market stream
          </li>
          <li>
            <span className="auth-feature-icon">📊</span>
            Interactive charts &amp; digit stats
          </li>
          <li>
            <span className="auth-feature-icon">🛡</span>
            Secure MongoDB-backed accounts
          </li>
        </ul>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card-head">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          {children}
        </div>
        <p className="auth-back">
          <Link href="/">← Back to home</Link>
        </p>
      </main>
    </div>
  );
}
