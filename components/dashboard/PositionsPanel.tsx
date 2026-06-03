"use client";

import type { ClosedPosition, Position, SessionStats, Transaction } from "@/lib/dashboard/portfolio";

type SideTab = "open" | "closed" | "transactions";

type PositionsPanelProps = {
  sideTab: SideTab;
  onSideTabChange: (tab: SideTab) => void;
  openPositions: Position[];
  closedPositions: ClosedPosition[];
  transactions: Transaction[];
  sessionStats: SessionStats;
};

function formatMoney(value: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PositionsPanel({
  sideTab,
  onSideTabChange,
  openPositions,
  closedPositions,
  transactions,
  sessionStats,
}: PositionsPanelProps) {
  return (
    <>
      <div className="dash-side-tabs">
        <button
          type="button"
          className={`dash-side-tab ${sideTab === "open" ? "is-active" : ""}`}
          onClick={() => onSideTabChange("open")}
        >
          Open ({openPositions.length})
        </button>
        <button
          type="button"
          className={`dash-side-tab ${sideTab === "closed" ? "is-active" : ""}`}
          onClick={() => onSideTabChange("closed")}
        >
          Closed ({closedPositions.length})
        </button>
        <button
          type="button"
          className={`dash-side-tab ${sideTab === "transactions" ? "is-active" : ""}`}
          onClick={() => onSideTabChange("transactions")}
        >
          Transactions
        </button>
      </div>

      <div className="dash-side-content">
        {sideTab === "open" &&
          (openPositions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>
                ◎
              </span>
              <p className="dash-empty-title">No open positions</p>
              <p className="dash-empty-sub">Your active trades will appear here</p>
            </div>
          ) : (
            <ul className="dash-pos-list">
              {openPositions.map((pos) => (
                <li key={pos.id} className="dash-pos-card">
                  <div className="dash-pos-card-head">
                    <strong>{pos.displayName}</strong>
                    <span className="dash-pos-tag">{pos.direction}</span>
                  </div>
                  <div className="dash-pos-card-meta">
                    <span>Stake ${formatMoney(pos.stake)}</span>
                    <span>@ {formatMoney(pos.entryPrice)}</span>
                  </div>
                  <div className="dash-pos-card-time">{formatTime(pos.openedAt)}</div>
                </li>
              ))}
            </ul>
          ))}

        {sideTab === "closed" &&
          (closedPositions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>
                ◎
              </span>
              <p className="dash-empty-title">No closed positions</p>
              <p className="dash-empty-sub">Completed trades will appear here</p>
            </div>
          ) : (
            <ul className="dash-pos-list">
              {closedPositions.map((pos) => (
                <li key={pos.id} className="dash-pos-card">
                  <div className="dash-pos-card-head">
                    <strong>{pos.displayName}</strong>
                    <span
                      className={`dash-pos-pl${pos.profit >= 0 ? " dash-pos-pl--win" : " dash-pos-pl--loss"}`}
                    >
                      {pos.profit >= 0 ? "+" : ""}
                      {formatMoney(pos.profit)} USD
                    </span>
                  </div>
                  <div className="dash-pos-card-meta">
                    <span>{pos.direction}</span>
                    <span>${formatMoney(pos.stake)} stake</span>
                  </div>
                  <div className="dash-pos-card-time">{formatTime(pos.closedAt)}</div>
                </li>
              ))}
            </ul>
          ))}

        {sideTab === "transactions" &&
          (transactions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>
                ◎
              </span>
              <p className="dash-empty-title">No transactions</p>
              <p className="dash-empty-sub">Deposits and withdrawals will appear here</p>
            </div>
          ) : (
            <ul className="dash-pos-list">
              {transactions.map((tx) => (
                <li key={tx.id} className="dash-pos-card">
                  <div className="dash-pos-card-head">
                    <strong>{tx.type === "deposit" ? "Deposit" : "Withdrawal"}</strong>
                    <span className={tx.type === "deposit" ? "dash-pos-pl--win" : "dash-pos-pl--loss"}>
                      {tx.type === "deposit" ? "+" : "-"}${formatMoney(tx.amount)}
                    </span>
                  </div>
                  <div className="dash-pos-card-time">{formatTime(tx.createdAt)}</div>
                </li>
              ))}
            </ul>
          ))}
      </div>

      <div className="dash-session">
        <div className="dash-session-row">
          <span className="dash-session-label">Last Session</span>
          <span className="dash-session-val">
            {sessionStats.tradeCount === 0
              ? "No trades yet"
              : `${sessionStats.tradeCount} trades (${sessionStats.wins}W / ${sessionStats.losses}L)`}
          </span>
        </div>
        <div className="dash-session-row">
          <span className="dash-session-label">Session P/L</span>
          <span
            className={`dash-session-pl${sessionStats.profit < 0 ? " dash-session-pl--loss" : ""}`}
          >
            {sessionStats.tradeCount === 0
              ? "—"
              : `${sessionStats.profit >= 0 ? "+" : ""}${formatMoney(sessionStats.profit)} USD`}
          </span>
        </div>
      </div>
    </>
  );
}
