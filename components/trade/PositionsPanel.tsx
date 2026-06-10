"use client";

import { useEffect, useState } from "react";

import type { ClosedPosition, Position, SessionStats, Transaction } from "@/lib/trade/portfolio";

const CLOSED_INITIAL = 10;
const CLOSED_PAGE_SIZE = 10;

type SideTab = "open" | "closed" | "transactions";

type PositionsPanelProps = {
  sideTab: SideTab;
  onSideTabChange: (tab: SideTab) => void;
  openPositions: Position[];
  closedPositions: ClosedPosition[];
  transactions: Transaction[];
  sessionStats: SessionStats;
  autoTrading?: boolean;
};

const DIRECTION_LABELS: Record<Position["direction"], string> = {
  even: "Even",
  odd: "Odd",
  match: "Match",
  differ: "Differ",
  over: "Over",
  under: "Under",
};

function formatMoney(value: number, digits = 2) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatSignedMoney(value: number) {
  const prefix = value >= 0 ? "+" : "";
  return `${prefix}${formatMoney(value)}`;
}

function parseMarketName(displayName: string) {
  const trimmed = displayName.trim();
  const match = trimmed.match(/^(.+?)\s+(Index|index)$/);
  if (match) {
    return { title: match[1], subtitle: "Index" };
  }
  return { title: trimmed, subtitle: "Contract" };
}

function MarketIcon() {
  return (
    <span className="dash-pos-market-icon" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none">
        <rect width="24" height="24" rx="6" fill="url(#posIconGrad)" />
        <path
          d="M6 16l3-5 3 4 5-6 4-3-3-5z"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <defs>
          <linearGradient id="posIconGrad" x1="0" y1="0" x2="24" y2="24">
            <stop stopColor="#14b8a6" />
            <stop offset="1" stopColor="#3b82f6" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}

function ContractMetrics({
  profitLabel,
  profitValue,
  profitPositive,
  stake,
  contractValue,
  payout,
}: {
  profitLabel: string;
  profitValue: number;
  profitPositive: boolean;
  stake: number;
  contractValue: number;
  payout: number;
}) {
  return (
    <div className="dash-pos-metrics">
      <div className="dash-pos-metric">
        <span className="dash-pos-metric-label">{profitLabel}</span>
        <span
          className={`dash-pos-metric-val${profitPositive ? " dash-pos-metric-val--profit" : " dash-pos-metric-val--loss"}`}
        >
          {formatSignedMoney(profitValue)}
        </span>
      </div>
      <div className="dash-pos-metric">
        <span className="dash-pos-metric-label">Contract value:</span>
        <span className="dash-pos-metric-val dash-pos-metric-val--profit">
          {formatMoney(contractValue)}
        </span>
      </div>
      <div className="dash-pos-metric">
        <span className="dash-pos-metric-label">Stake:</span>
        <span className="dash-pos-metric-val">{formatMoney(stake)}</span>
      </div>
      <div className="dash-pos-metric">
        <span className="dash-pos-metric-label">Potential payout:</span>
        <span className="dash-pos-metric-val">{formatMoney(payout)}</span>
      </div>
    </div>
  );
}

function OpenContractCard({ pos }: { pos: Position }) {
  const { title, subtitle } = parseMarketName(pos.displayName);
  const potentialProfit = pos.winPayout - pos.stake;

  return (
    <li className="dash-pos-card">
      <div className="dash-pos-card-top">
        <MarketIcon />
        <div className="dash-pos-card-titleblock">
          <strong className="dash-pos-card-title">{title}</strong>
          <span className="dash-pos-card-subtitle">{subtitle}</span>
        </div>
        <span className="dash-pos-direction">
          <span className="dash-pos-direction-dot" aria-hidden />
          {DIRECTION_LABELS[pos.direction]}
        </span>
      </div>
      <p className="dash-pos-status">Trade open</p>
      <span className="dash-pos-currency">USD</span>
      <ContractMetrics
        profitLabel="Total profit/loss:"
        profitValue={potentialProfit}
        profitPositive={potentialProfit >= 0}
        stake={pos.stake}
        contractValue={pos.winPayout}
        payout={pos.winPayout}
      />
    </li>
  );
}

function ClosedContractCard({ pos }: { pos: ClosedPosition }) {
  const { title, subtitle } = parseMarketName(pos.displayName);
  const contractValue = pos.profit > 0 ? pos.winPayout : Math.max(0, pos.stake + pos.profit);

  return (
    <li className="dash-pos-card">
      <div className="dash-pos-card-top">
        <MarketIcon />
        <div className="dash-pos-card-titleblock">
          <strong className="dash-pos-card-title">{title}</strong>
          <span className="dash-pos-card-subtitle">{subtitle}</span>
        </div>
        <span className="dash-pos-direction">
          <span className="dash-pos-direction-dot" aria-hidden />
          {DIRECTION_LABELS[pos.direction]}
        </span>
      </div>
      <p className="dash-pos-status">Trade Complete</p>
      <span className="dash-pos-currency">USD</span>
      <ContractMetrics
        profitLabel="Total profit/loss:"
        profitValue={pos.profit}
        profitPositive={pos.profit >= 0}
        stake={pos.stake}
        contractValue={contractValue}
        payout={pos.winPayout}
      />
    </li>
  );
}

function TransactionCard({ tx }: { tx: Transaction }) {
  const isDeposit = tx.type === "deposit";
  const status = tx.status ?? (isDeposit ? "completed" : "completed");
  const statusLabel =
    status === "pending"
      ? "Pending approval"
      : status === "rejected"
        ? "Rejected"
        : "Completed";

  return (
    <li className="dash-pos-card dash-pos-card--tx">
      <div className="dash-pos-card-top">
        <span className="dash-pos-tx-icon" aria-hidden>
          {isDeposit ? "↓" : "↑"}
        </span>
        <div className="dash-pos-card-titleblock">
          <strong className="dash-pos-card-title">{isDeposit ? "Deposit" : "Withdrawal"}</strong>
          <span className="dash-pos-card-subtitle">Wallet</span>
        </div>
        <span
          className={`dash-pos-direction dash-pos-direction--${isDeposit ? "profit" : "loss"}`}
        >
          {isDeposit ? "+" : "−"}
          {formatMoney(tx.amount)}
        </span>
      </div>
      <p
        className={`dash-pos-status${
          status === "pending"
            ? " dash-pos-status--pending"
            : status === "rejected"
              ? " dash-pos-status--rejected"
              : " dash-pos-status--complete"
        }`}
      >
        {statusLabel}
      </p>
      <span className="dash-pos-currency">USD</span>
    </li>
  );
}

export function PositionsPanel({
  sideTab,
  onSideTabChange,
  openPositions,
  closedPositions,
  transactions,
  sessionStats,
  autoTrading = false,
}: PositionsPanelProps) {
  const [closedVisibleCount, setClosedVisibleCount] = useState(CLOSED_INITIAL);
  const sessionProfitPositive = sessionStats.profit >= 0;
  const openCountLabel =
    openPositions.length === 1 ? "1 open position" : `${openPositions.length} open positions`;

  const visibleClosedPositions = closedPositions.slice(0, closedVisibleCount);
  const hasMoreClosed = closedPositions.length > closedVisibleCount;
  const remainingClosed = closedPositions.length - closedVisibleCount;

  useEffect(() => {
    if (sideTab !== "closed") {
      setClosedVisibleCount(CLOSED_INITIAL);
    }
  }, [sideTab]);

  useEffect(() => {
    setClosedVisibleCount((count) =>
      Math.max(CLOSED_INITIAL, Math.min(count, closedPositions.length)),
    );
  }, [closedPositions.length]);

  return (
    <div className="dash-positions-panel">
      <header className="dash-side-header">
        <div className="dash-side-header-text">
          <h2 className="dash-side-title">Portfolio</h2>
          <p className="dash-side-subtitle">Positions & wallet activity</p>
        </div>
        <span className="dash-side-header-badge">
          {openPositions.length} open
        </span>
      </header>

      <div className="dash-side-tabs">
        <button
          type="button"
          className={`dash-side-tab${sideTab === "open" ? " is-active" : ""}`}
          onClick={() => onSideTabChange("open")}
        >
          Open ({openPositions.length})
        </button>
        <button
          type="button"
          className={`dash-side-tab${sideTab === "closed" ? " is-active" : ""}`}
          onClick={() => onSideTabChange("closed")}
        >
          Closed ({closedPositions.length})
        </button>
        <button
          type="button"
          className={`dash-side-tab${sideTab === "transactions" ? " is-active" : ""}`}
          onClick={() => onSideTabChange("transactions")}
        >
          Transactions
        </button>
      </div>

      <div className="dash-side-content">
        {sideTab === "open" &&
          (openPositions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>📊</span>
              <p className="dash-empty-title">No open positions</p>
              <p className="dash-empty-sub">Place a trade to see live contracts here</p>
            </div>
          ) : (
            <ul className="dash-pos-list">
              {openPositions.map((pos) => (
                <OpenContractCard key={pos.id} pos={pos} />
              ))}
            </ul>
          ))}

        {sideTab === "closed" &&
          (closedPositions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>✓</span>
              <p className="dash-empty-title">No closed positions</p>
              <p className="dash-empty-sub">Completed trades will appear here</p>
            </div>
          ) : (
            <>
              <ul className="dash-pos-list">
                {visibleClosedPositions.map((pos) => (
                  <ClosedContractCard key={pos.id} pos={pos} />
                ))}
              </ul>
              {hasMoreClosed && (
                <div className="dash-pos-load-more-wrap">
                  <button
                    type="button"
                    className="dash-pos-load-more"
                    onClick={() =>
                      setClosedVisibleCount((count) =>
                        Math.min(count + CLOSED_PAGE_SIZE, closedPositions.length),
                      )
                    }
                  >
                    Load more ({remainingClosed} remaining)
                  </button>
                </div>
              )}
            </>
          ))}

        {sideTab === "transactions" &&
          (transactions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>💳</span>
              <p className="dash-empty-title">No transactions</p>
              <p className="dash-empty-sub">Deposits and withdrawals will appear here</p>
            </div>
          ) : (
            <ul className="dash-pos-list">
              {transactions.map((tx) => (
                <TransactionCard key={tx.id} tx={tx} />
              ))}
            </ul>
          ))}
      </div>

      <footer className="dash-session">
        <div className="dash-session-top">
          {autoTrading && (
            <span className="dash-session-auto">
              <span className="dash-session-auto-dot" aria-hidden />
              Auto-Trading
            </span>
          )}
          <span className="dash-session-stats">
            {sessionStats.tradeCount === 0
              ? "No trades yet"
              : `${sessionStats.tradeCount} trades (${sessionStats.wins}W / ${sessionStats.losses}L)`}
          </span>
        </div>
        <div className="dash-session-pl-row">
          <span className="dash-session-label">Session P/L:</span>
          <span
            className={`dash-session-pl${sessionProfitPositive ? "" : " dash-session-pl--loss"}`}
          >
            {sessionStats.tradeCount === 0
              ? "—"
              : `${sessionStats.profit >= 0 ? "+" : ""}${formatMoney(sessionStats.profit)} USD`}
          </span>
        </div>
        {sideTab === "open" && openPositions.length > 0 && (
          <p className="dash-session-footnote">{openCountLabel}</p>
        )}
      </footer>
    </div>
  );
}
