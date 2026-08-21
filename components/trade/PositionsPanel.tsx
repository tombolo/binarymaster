"use client";

import { useEffect, useRef, useState } from "react";

import type { ClosedPosition, Position, SessionStats, Transaction } from "@/lib/trade/portfolio";

const CLOSED_INITIAL = 10;
const CLOSED_PAGE_SIZE = 10;
const ENTER_MS = 520;
const EXIT_MS = 620;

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

type OpenPhase = "enter" | "shown" | "exit-win" | "exit-loss" | "exit";

type AnimatedOpenItem = {
  pos: Position;
  phase: OpenPhase;
  profit?: number;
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

function useNow(active: boolean, intervalMs = 100) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  return now;
}

function OpenContractCard({
  pos,
  phase,
  profit,
}: {
  pos: Position;
  phase: OpenPhase;
  profit?: number;
}) {
  const { title, subtitle } = parseMarketName(pos.displayName);
  const potentialProfit = pos.winPayout - pos.stake;
  const now = useNow(phase === "enter" || phase === "shown");
  const totalMs = Math.max(1, pos.expiresAt - pos.openedAt);
  const leftMs = Math.max(0, pos.expiresAt - now);
  const progress = Math.min(1, Math.max(0, 1 - leftMs / totalMs));
  const secondsLeft = Math.max(0, Math.ceil(leftMs / 1000));
  const isExiting = phase.startsWith("exit");
  const isWinExit = phase === "exit-win";
  const isLossExit = phase === "exit-loss";
  const displayProfit = isExiting && profit != null ? profit : potentialProfit;
  const displayPositive = displayProfit >= 0;

  const statusLabel = isWinExit
    ? "Won"
    : isLossExit
      ? "Lost"
      : isExiting
        ? "Settling…"
        : secondsLeft <= 0
          ? "Settling…"
          : `Open · ${secondsLeft}s`;

  return (
    <li
      className={`dash-pos-item${
        phase === "enter"
          ? " is-entering"
          : isExiting
            ? ` is-exiting${isWinExit ? " is-exiting-win" : ""}${isLossExit ? " is-exiting-loss" : ""}`
            : " is-shown"
      }`}
    >
      <div className="dash-pos-item-clip">
        <article className="dash-pos-card dash-pos-card--open">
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

          <div className="dash-pos-status-row">
            <p
              className={`dash-pos-status${
                isWinExit
                  ? " dash-pos-status--complete"
                  : isLossExit
                    ? " dash-pos-status--rejected"
                    : ""
              }`}
            >
              {statusLabel}
            </p>
            <span className="dash-pos-currency">USD</span>
          </div>

          {!isExiting && (
            <div className="dash-pos-timer" aria-hidden>
              <div className="dash-pos-timer-track">
                <div
                  className={`dash-pos-timer-fill${progress > 0.85 ? " is-urgent" : ""}`}
                  style={{ transform: `scaleX(${progress})` }}
                />
              </div>
            </div>
          )}

          <ContractMetrics
            profitLabel={isExiting ? "Result:" : "Potential profit:"}
            profitValue={displayProfit}
            profitPositive={displayPositive}
            stake={pos.stake}
            contractValue={isExiting && !displayPositive ? Math.max(0, pos.stake + displayProfit) : pos.winPayout}
            payout={pos.winPayout}
          />
        </article>
      </div>
    </li>
  );
}

function useAnimatedOpenPositions(
  openPositions: Position[],
  closedPositions: ClosedPosition[],
): AnimatedOpenItem[] {
  const [items, setItems] = useState<AnimatedOpenItem[]>(() =>
    openPositions.map((pos) => ({ pos, phase: "shown" as const })),
  );
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const exitTimers = useRef<Map<string, number>>(new Map());
  const enterTimers = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const current = itemsRef.current;
    const openIds = new Set(openPositions.map((p) => p.id));
    const closedById = new Map(closedPositions.map((c) => [c.id, c]));

    const openOrdered: AnimatedOpenItem[] = [];
    for (const pos of openPositions) {
      const existing = current.find((i) => i.pos.id === pos.id);
      if (!existing || existing.phase.startsWith("exit")) {
        openOrdered.push({ pos, phase: "enter" });
        if (!enterTimers.current.has(pos.id)) {
          const timer = window.setTimeout(() => {
            setItems((prev) =>
              prev.map((item) =>
                item.pos.id === pos.id && item.phase === "enter"
                  ? { ...item, phase: "shown", pos }
                  : item,
              ),
            );
            enterTimers.current.delete(pos.id);
          }, ENTER_MS);
          enterTimers.current.set(pos.id, timer);
        }
      } else {
        openOrdered.push({
          pos,
          phase: existing.phase,
          profit: existing.profit,
        });
      }
    }

    const exitingOrdered: AnimatedOpenItem[] = [];
    for (const item of current) {
      if (openIds.has(item.pos.id)) continue;

      const closed = closedById.get(item.pos.id);
      if (item.phase.startsWith("exit")) {
        if (
          closed &&
          (item.phase === "exit" || item.profit == null) &&
          (closed.profit > 0 ? "exit-win" : "exit-loss") !== item.phase
        ) {
          exitingOrdered.push({
            pos: item.pos,
            phase: closed.profit > 0 ? "exit-win" : "exit-loss",
            profit: closed.profit,
          });
        } else {
          exitingOrdered.push(item);
        }
        continue;
      }

      const phase: OpenPhase =
        closed == null ? "exit" : closed.profit > 0 ? "exit-win" : "exit-loss";
      exitingOrdered.push({
        pos: item.pos,
        phase,
        profit: closed?.profit,
      });

      if (!exitTimers.current.has(item.pos.id)) {
        const timer = window.setTimeout(() => {
          setItems((prev) => prev.filter((i) => i.pos.id !== item.pos.id));
          exitTimers.current.delete(item.pos.id);
        }, EXIT_MS);
        exitTimers.current.set(item.pos.id, timer);
      }
    }

    const next = [...openOrdered, ...exitingOrdered];
    const same =
      next.length === current.length &&
      next.every((item, index) => {
        const prev = current[index];
        return (
          prev &&
          prev.pos.id === item.pos.id &&
          prev.phase === item.phase &&
          prev.profit === item.profit &&
          prev.pos.expiresAt === item.pos.expiresAt
        );
      });

    if (!same) {
      setItems(next);
    }
  }, [openPositions, closedPositions]);

  useEffect(() => {
    return () => {
      for (const timer of exitTimers.current.values()) window.clearTimeout(timer);
      for (const timer of enterTimers.current.values()) window.clearTimeout(timer);
      exitTimers.current.clear();
      enterTimers.current.clear();
    };
  }, []);

  return items;
}

function ClosedContractCard({ pos }: { pos: ClosedPosition }) {
  const { title, subtitle } = parseMarketName(pos.displayName);
  const contractValue = pos.profit > 0 ? pos.winPayout : Math.max(0, pos.stake + pos.profit);

  return (
    <li className="dash-pos-item is-shown">
      <div className="dash-pos-item-clip">
        <article className="dash-pos-card">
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
          <p className="dash-pos-status dash-pos-status--complete">Trade Complete</p>
          <span className="dash-pos-currency">USD</span>
          <ContractMetrics
            profitLabel="Total profit/loss:"
            profitValue={pos.profit}
            profitPositive={pos.profit >= 0}
            stake={pos.stake}
            contractValue={contractValue}
            payout={pos.winPayout}
          />
        </article>
      </div>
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
    <li className="dash-pos-item is-shown">
      <div className="dash-pos-item-clip">
        <article className="dash-pos-card dash-pos-card--tx">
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
        </article>
      </div>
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
  const animatedOpen = useAnimatedOpenPositions(openPositions, closedPositions);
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
        <span className="dash-side-header-badge">{openPositions.length} open</span>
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
          (animatedOpen.length === 0 ? (
            <div className="dash-empty dash-empty--fade">
              <span className="dash-empty-icon" aria-hidden>
                📊
              </span>
              <p className="dash-empty-title">No open positions</p>
              <p className="dash-empty-sub">Place a trade to see live contracts here</p>
            </div>
          ) : (
            <ul className="dash-pos-list">
              {animatedOpen.map((item) => (
                <OpenContractCard
                  key={item.pos.id}
                  pos={item.pos}
                  phase={item.phase}
                  profit={item.profit}
                />
              ))}
            </ul>
          ))}

        {sideTab === "closed" &&
          (closedPositions.length === 0 ? (
            <div className="dash-empty">
              <span className="dash-empty-icon" aria-hidden>
                ✓
              </span>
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
              <span className="dash-empty-icon" aria-hidden>
                💳
              </span>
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
