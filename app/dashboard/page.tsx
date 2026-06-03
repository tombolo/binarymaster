import type { Metadata } from "next";
import Link from "next/link";
import "./dashboard.css";

export const metadata: Metadata = {
  title: "Dashboard | Pass Trades",
  description: "Your Pass Trades account dashboard",
};

const OPEN_POSITIONS = [
  { pair: "BTC/USD", dir: "CALL" as const, pnl: "+$142.00" },
  { pair: "EUR/USD", dir: "PUT" as const, pnl: "+$38.50" },
  { pair: "GOLD", dir: "CALL" as const, pnl: "-$12.00" },
];

export default function DashboardPage() {
  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <Link href="/dashboard" className="dashboard-logo">
          <span>
            <em>Pass</em> Trades
          </span>
        </Link>
        <div className="dashboard-header-actions">
          <Link href="/" className="dashboard-link-home">
            ← Home
          </Link>
          <Link href="/#cta" className="dashboard-link-trade">
            New Trade
          </Link>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="dashboard-welcome">
          <h1>Trading Dashboard</h1>
          <p>Welcome back — your account overview and open positions.</p>
        </div>

        <div className="dashboard-stats">
          <div className="dashboard-stat">
            <p className="dashboard-stat-label">Account Balance</p>
            <p className="dashboard-stat-value">$10,248.50</p>
          </div>
          <div className="dashboard-stat">
            <p className="dashboard-stat-label">Today&apos;s P&amp;L</p>
            <p className="dashboard-stat-value dashboard-stat-value--up">+$168.50</p>
          </div>
          <div className="dashboard-stat">
            <p className="dashboard-stat-label">Open Positions</p>
            <p className="dashboard-stat-value">3</p>
          </div>
          <div className="dashboard-stat">
            <p className="dashboard-stat-label">Win Rate (7d)</p>
            <p className="dashboard-stat-value dashboard-stat-value--up">68%</p>
          </div>
        </div>

        <div className="dashboard-grid">
          <section className="dashboard-panel">
            <h2>Open Positions</h2>
            <div className="dashboard-positions">
              {OPEN_POSITIONS.map((pos) => (
                <div key={pos.pair} className="dashboard-position">
                  <div>
                    <p className="dashboard-position-pair">{pos.pair}</p>
                    <span
                      className={`dashboard-position-dir dashboard-position-dir--${pos.dir === "CALL" ? "call" : "put"}`}
                    >
                      {pos.dir}
                    </span>
                  </div>
                  <span
                    className={`dashboard-position-pnl ${pos.pnl.startsWith("+") ? "dashboard-position-pnl--pos" : ""}`}
                  >
                    {pos.pnl}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="dashboard-panel">
            <h2>Quick Actions</h2>
            <div className="dashboard-quick-actions">
              <Link href="/#markets" className="dashboard-action-btn dashboard-action-btn--primary">
                Place Trade
              </Link>
              <Link href="/#platform" className="dashboard-action-btn dashboard-action-btn--secondary">
                View Platform
              </Link>
              <Link href="/#contact" className="dashboard-action-btn dashboard-action-btn--secondary">
                Account Support
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
