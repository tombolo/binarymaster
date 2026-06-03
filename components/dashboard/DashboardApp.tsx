"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/home/Logo";
import { DashboardChart } from "./DashboardChart";
import { DigitStats } from "./DigitStats";
import { useDerivMarket } from "@/hooks/useDerivMarket";

const STAKE_PRESETS = [1, 5, 10, 25, 50, 100];

type SideTab = "open" | "closed" | "transactions";
type TradeMode = "auto" | "manual";
type TradeType = "even-odd" | "match" | "over-under";

export function DashboardApp() {
  const [sideTab, setSideTab] = useState<SideTab>("open");
  const [tradeMode, setTradeMode] = useState<TradeMode>("auto");
  const [tradeType, setTradeType] = useState<TradeType>("even-odd");
  const [stake, setStake] = useState(10);
  const [amountMode, setAmountMode] = useState<"stake" | "payout">("stake");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [marketOpen, setMarketOpen] = useState(false);
  const marketRef = useRef<HTMLDivElement>(null);

  const {
    markets,
    symbol,
    displayName,
    status,
    error,
    loadingHistory,
    price,
    priceChange,
    priceChangePct,
    chartPoints,
    digitStats,
    lastDigit,
    selectMarket,
  } = useDerivMarket();

  const openCount = 0;
  const closedCount = 0;

  useEffect(() => {
    if (!marketOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!marketRef.current?.contains(event.target as Node)) {
        setMarketOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [marketOpen]);

  const formatPrice = (value: number) =>
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const changeSign = priceChange >= 0 ? "+" : "-";
  const changeColorClass = priceChange >= 0 ? "dash-price-change--up" : "dash-price-change--down";

  return (
    <div className="dash">
      <header className="dash-header">
        <div className="dash-header-left">
          <Link href="/dashboard" className="dash-logo-symbol" aria-label="Pass Trades">
            <LogoMark size={34} />
          </Link>
          <nav className="dash-nav" aria-label="Dashboard">
            <Link href="/dashboard" className="dash-nav-item dash-nav-item--active">
              <span className="dash-nav-icon" aria-hidden>⌂</span>
              Trader&apos;s Hub
            </Link>
            <button type="button" className="dash-nav-item">
              <span className="dash-nav-icon" aria-hidden>↓</span>
              Deposit
            </button>
            <button type="button" className="dash-nav-item">
              <span className="dash-nav-icon" aria-hidden>↑</span>
              Withdraw
            </button>
            <button type="button" className="dash-nav-item">
              <span className="dash-nav-icon" aria-hidden>🕐</span>
              History
            </button>
            <button type="button" className="dash-nav-item">
              <span className="dash-nav-icon" aria-hidden>💬</span>
              Chat
            </button>
          </nav>
        </div>

        <div className="dash-header-right">
          <button type="button" className="dash-account-select">
            <span className="dash-account-badge">PT</span>
            Pass Trades
            <span className="dash-chevron" aria-hidden>▾</span>
          </button>
          <button type="button" className="dash-pill-btn dash-pill-btn--ai">
            AI
          </button>
          <button type="button" className="dash-icon-btn" aria-label="Sound">
            🔊
          </button>
          <button type="button" className="dash-icon-btn" aria-label="Theme">
            ☀
          </button>
          <span className="dash-user-badge">R</span>
          <span className="dash-balance">$ 0.00</span>
          <button type="button" className="dash-deposit-btn">
            Deposit
          </button>
          <button type="button" className="dash-icon-btn" aria-label="Notifications">
            🔔
          </button>
          <button type="button" className="dash-icon-btn dash-icon-btn--avatar" aria-label="Profile">
            👤
          </button>
        </div>
      </header>

      <div className="dash-body">
        {/* Left — positions */}
        <aside className={`dash-side${leftOpen ? "" : " is-collapsed"}`}>
          <button
            type="button"
            className="dash-panel-toggle dash-panel-toggle--left"
            onClick={() => setLeftOpen((o) => !o)}
            aria-label={leftOpen ? "Collapse positions panel" : "Expand positions panel"}
            aria-expanded={leftOpen}
          >
            <span className="dash-panel-toggle-icon" aria-hidden>
              {leftOpen ? "<<" : ">>"}
            </span>
          </button>

          <div className="dash-side-inner">
          <div className="dash-side-tabs">
            <button
              type="button"
              className={`dash-side-tab ${sideTab === "open" ? "is-active" : ""}`}
              onClick={() => setSideTab("open")}
            >
              Open ({openCount})
            </button>
            <button
              type="button"
              className={`dash-side-tab ${sideTab === "closed" ? "is-active" : ""}`}
              onClick={() => setSideTab("closed")}
            >
              Closed ({closedCount})
            </button>
            <button
              type="button"
              className={`dash-side-tab ${sideTab === "transactions" ? "is-active" : ""}`}
              onClick={() => setSideTab("transactions")}
            >
              Transactions
            </button>
          </div>

          <div className="dash-side-content">
            {sideTab === "open" && (
              <div className="dash-empty">
                <span className="dash-empty-icon" aria-hidden>◎</span>
                <p className="dash-empty-title">No open positions</p>
                <p className="dash-empty-sub">Your active trades will appear here</p>
              </div>
            )}
            {sideTab === "closed" && (
              <div className="dash-empty">
                <span className="dash-empty-icon" aria-hidden>◎</span>
                <p className="dash-empty-title">No closed positions</p>
                <p className="dash-empty-sub">Completed trades will appear here</p>
              </div>
            )}
            {sideTab === "transactions" && (
              <div className="dash-empty">
                <span className="dash-empty-icon" aria-hidden>◎</span>
                <p className="dash-empty-title">No transactions</p>
                <p className="dash-empty-sub">Deposits and withdrawals will appear here</p>
              </div>
            )}
          </div>

          <div className="dash-session">
            <div className="dash-session-row">
              <span className="dash-session-label">Last Session</span>
              <span className="dash-session-val">3 trades (2W / 1L)</span>
            </div>
            <div className="dash-session-row">
              <span className="dash-session-label">Session P/L</span>
              <span className="dash-session-pl">+18.56 USD</span>
            </div>
          </div>
          </div>
        </aside>

        {/* Center — chart */}
        <main className="dash-center">
          <div className="dash-chart-head">
            <div className="dash-market-picker" ref={marketRef}>
              <button
                type="button"
                className="dash-asset-pill"
                onClick={() => setMarketOpen((open) => !open)}
                aria-expanded={marketOpen}
                aria-haspopup="listbox"
              >
                {displayName}
                <span className="dash-chevron">▾</span>
              </button>
              {marketOpen && (
                <ul className="dash-market-menu" role="listbox" aria-label="Volatility markets">
                  {markets.map((market) => (
                    <li key={market.symbol} role="option" aria-selected={market.symbol === symbol}>
                      <button
                        type="button"
                        className={`dash-market-option${market.symbol === symbol ? " is-active" : ""}`}
                        onClick={() => {
                          selectMarket(market.symbol);
                          setMarketOpen(false);
                        }}
                      >
                        {market.displayName}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="dash-price-block">
              <span className="dash-price">
                {status === "connected" ? formatPrice(price) : status === "connecting" ? "…" : "—"}
              </span>
              <span className={`dash-price-change ${changeColorClass}`}>
                {status === "connected" ? (
                  <>
                    {changeSign}
                    {formatPrice(Math.abs(priceChange))} ({changeSign}
                    {Math.abs(priceChangePct).toFixed(2)}%)
                  </>
                ) : error ? (
                  error
                ) : (
                  "Connecting…"
                )}
              </span>
            </div>
          </div>

          <div className="dash-chart-area">
            <div className="dash-chart-toolbar">
              <button type="button" className="dash-tool-btn is-active">
                1T
              </button>
              <button type="button" className="dash-tool-btn" aria-label="Draw">
                ✎
              </button>
              <button type="button" className="dash-tool-btn" aria-label="Chart type">
                ▤
              </button>
              <button type="button" className="dash-tool-btn" aria-label="Crosshair">
                ⊕
              </button>
              <button type="button" className="dash-tool-btn" aria-label="Download">
                ↓
              </button>
            </div>
            <div className="dash-chart-wrap">
              <DashboardChart points={chartPoints} loading={loadingHistory} />
              <DigitStats stats={digitStats} lastDigit={lastDigit} />
            </div>
          </div>
        </main>

        {/* Right — controls */}
        <aside className={`dash-trade${rightOpen ? "" : " is-collapsed"}`}>
          <button
            type="button"
            className="dash-panel-toggle dash-panel-toggle--right"
            onClick={() => setRightOpen((o) => !o)}
            aria-label={rightOpen ? "Collapse trade panel" : "Expand trade panel"}
            aria-expanded={rightOpen}
          >
            <span className="dash-panel-toggle-icon" aria-hidden>
              {rightOpen ? ">>" : "<<"}
            </span>
          </button>

          <div className="dash-trade-inner">
          <div className="dash-mode-toggle">
            <button
              type="button"
              className={tradeMode === "auto" ? "is-active" : ""}
              onClick={() => setTradeMode("auto")}
            >
              AUTO
            </button>
            <button
              type="button"
              className={tradeMode === "manual" ? "is-active" : ""}
              onClick={() => setTradeMode("manual")}
            >
              MANUAL
            </button>
          </div>

          <div className="dash-type-tabs">
            <button
              type="button"
              className={tradeType === "even-odd" ? "is-active" : ""}
              onClick={() => setTradeType("even-odd")}
            >
              Even / Odd
            </button>
            <button
              type="button"
              className={tradeType === "match" ? "is-active" : ""}
              onClick={() => setTradeType("match")}
            >
              Match / Differ
            </button>
            <button
              type="button"
              className={tradeType === "over-under" ? "is-active" : ""}
              onClick={() => setTradeType("over-under")}
            >
              Over / Under
            </button>
          </div>

          <div className="dash-stake-section">
            <div className="dash-stake-toggle">
              <button
                type="button"
                className={amountMode === "stake" ? "is-active" : ""}
                onClick={() => setAmountMode("stake")}
              >
                Stake
              </button>
              <button
                type="button"
                className={amountMode === "payout" ? "is-active" : ""}
                onClick={() => setAmountMode("payout")}
              >
                Payout
              </button>
            </div>

            <div className="dash-stake-input">
              <button type="button" onClick={() => setStake((s) => Math.max(1, s - 1))}>
                −
              </button>
              <span className="dash-stake-val">
                {stake}
                <span className="dash-stake-currency">$</span>
              </span>
              <button type="button" onClick={() => setStake((s) => s + 1)}>
                +
              </button>
            </div>

            <div className="dash-stake-presets">
              {STAKE_PRESETS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={stake === v ? "is-active" : ""}
                  onClick={() => setStake(v)}
                >
                  ${v}
                </button>
              ))}
            </div>
          </div>

          <div className="dash-risk-row">
            <div className="dash-risk-box">
              <span>Target Profit</span>
              <strong>—</strong>
            </div>
            <div className="dash-risk-box dash-risk-box--loss">
              <span>Stop Loss</span>
              <strong>$999</strong>
            </div>
            <div className="dash-risk-box">
              <span>Multiplier</span>
              <strong>x2</strong>
            </div>
          </div>
          </div>

          <div className="dash-trade-actions">
            <button type="button" className="dash-trade-btn dash-trade-btn--even">
              <span className="dash-trade-btn-icon">▦</span>
              <span className="dash-trade-btn-label">Even</span>
              <span className="dash-trade-btn-amt">19.52 USD</span>
              <span className="dash-trade-btn-pct">95.22%</span>
            </button>
            <button type="button" className="dash-trade-btn dash-trade-btn--odd">
              <span className="dash-trade-btn-icon">△</span>
              <span className="dash-trade-btn-label">Odd</span>
              <span className="dash-trade-btn-amt">19.52 USD</span>
              <span className="dash-trade-btn-pct">95.22%</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
