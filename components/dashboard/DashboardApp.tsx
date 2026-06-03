"use client";

import { useEffect, useRef, useState } from "react";
import { ChartToolbar } from "./ChartToolbar";
import { DashModal } from "./DashModal";
import { DashboardChart, type DashboardChartHandle } from "./DashboardChart";
import { DashboardHeader } from "./DashboardHeader";
import { DigitStats } from "./DigitStats";
import { PositionsPanel } from "./PositionsPanel";
import { useDashboardUi } from "@/hooks/useDashboardUi";
import { useDerivMarket } from "@/hooks/useDerivMarket";
import { useTradingPortfolio } from "@/hooks/useTradingPortfolio";
import {
  DEFAULT_CHART_SETTINGS,
  type ChartSettings,
  type ChartTimeframe,
} from "@/lib/dashboard/chart-settings";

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
  const [chartSettings, setChartSettings] = useState<ChartSettings>(DEFAULT_CHART_SETTINGS);
  const marketRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<DashboardChartHandle>(null);

  const ui = useDashboardUi();
  const portfolio = useTradingPortfolio();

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
    chartData,
    digitStats,
    lastDigit,
    selectMarket,
    setTimeframe,
  } = useDerivMarket(chartSettings.timeframe);

  useEffect(() => {
    if (!marketOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!marketRef.current?.contains(event.target as Node)) setMarketOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [marketOpen]);

  const connectedNotifiedRef = useRef(false);

  useEffect(() => {
    if (status === "connected" && !connectedNotifiedRef.current) {
      connectedNotifiedRef.current = true;
      ui.pushNotification("Market connected", `Live stream active on ${displayName}`);
    }
  }, [status, displayName, ui]);

  useEffect(() => {
    if (ui.activeNav === "history") {
      setLeftOpen(true);
      setSideTab("closed");
    }
    if (ui.activeNav === "chat") {
      ui.setChatOpen(true);
    }
  }, [ui.activeNav]); // eslint-disable-line react-hooks/exhaustive-deps

  const formatPrice = (value: number) =>
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const changeSign = priceChange >= 0 ? "+" : "-";
  const changeColorClass = priceChange >= 0 ? "dash-price-change--up" : "dash-price-change--down";

  const handleTimeframeChange = (timeframe: ChartTimeframe) => {
    setChartSettings((prev) => ({ ...prev, timeframe }));
    setTimeframe(timeframe);
  };

  const handleChartSettingsChange = (patch: Partial<ChartSettings>) => {
    setChartSettings((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className={`dash dash--${ui.theme}${ui.aiOpen ? " dash--ai-open" : ""}`}>
      <DashboardHeader
        theme={ui.theme}
        soundOn={ui.soundOn}
        balance={portfolio.balance}
        notifications={ui.notifications}
        notifOpen={ui.notifOpen}
        accountOpen={ui.accountOpen}
        profileOpen={ui.profileOpen}
        aiOpen={ui.aiOpen}
        activeNav={ui.activeNav}
        onNav={ui.setActiveNav}
        onToggleTheme={ui.toggleTheme}
        onToggleSound={ui.toggleSound}
        onToggleNotif={() => ui.setNotifOpen((open) => !open)}
        onClearNotifications={ui.clearNotifications}
        onToggleAccount={() => ui.setAccountOpen((open) => !open)}
        onToggleProfile={() => ui.setProfileOpen((open) => !open)}
        onToggleAi={() => ui.setAiOpen((open) => !open)}
        onOpenModal={ui.setModal}
      />

      <div className="dash-body">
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
            <PositionsPanel
              sideTab={sideTab}
              onSideTabChange={setSideTab}
              openPositions={portfolio.openPositions}
              closedPositions={portfolio.closedPositions}
              transactions={portfolio.transactions}
              sessionStats={portfolio.sessionStats}
            />
          </div>
        </aside>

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
            <ChartToolbar
              settings={chartSettings}
              disabled={loadingHistory || status !== "connected"}
              onTimeframeChange={handleTimeframeChange}
              onSettingsChange={handleChartSettingsChange}
              onDownload={() => chartRef.current?.downloadPng()}
            />
            <div className={`dash-chart-wrap${chartSettings.drawMode ? " is-draw-mode" : ""}`}>
              <DashboardChart
                ref={chartRef}
                chartData={chartData}
                settings={chartSettings}
                symbol={symbol}
                loading={loadingHistory}
              />
              <DigitStats stats={digitStats} lastDigit={lastDigit} />
            </div>
          </div>
        </main>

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
                <strong>—</strong>
              </div>
              <div className="dash-risk-box">
                <span>Multiplier</span>
                <strong>—</strong>
              </div>
            </div>
          </div>

          <div className="dash-trade-actions">
            <button type="button" className="dash-trade-btn dash-trade-btn--even">
              <span className="dash-trade-btn-icon">▦</span>
              <span className="dash-trade-btn-label">Even</span>
              <span className="dash-trade-btn-amt">—</span>
              <span className="dash-trade-btn-pct">—</span>
            </button>
            <button type="button" className="dash-trade-btn dash-trade-btn--odd">
              <span className="dash-trade-btn-icon">△</span>
              <span className="dash-trade-btn-label">Odd</span>
              <span className="dash-trade-btn-amt">—</span>
              <span className="dash-trade-btn-pct">—</span>
            </button>
          </div>
        </aside>
      </div>

      {ui.modal && (
        <DashModal
          type={ui.modal}
          onClose={() => ui.setModal(null)}
          onSubmit={(amount) => {
            portfolio.addTransaction(ui.modal === "deposit" ? "deposit" : "withdraw", amount);
            ui.pushNotification(
              ui.modal === "deposit" ? "Deposit recorded" : "Withdrawal recorded",
              `$${amount.toFixed(2)} added to your demo ${ui.modal === "deposit" ? "balance" : "history"}.`,
            );
            ui.setModal(null);
          }}
        />
      )}

      {ui.aiOpen && (
        <aside className="dash-floating-panel dash-floating-panel--ai">
          <div className="dash-floating-panel-head">
            <strong>AI Assistant</strong>
            <button type="button" aria-label="Close AI panel" onClick={() => ui.setAiOpen(false)}>
              ×
            </button>
          </div>
          <p className="dash-floating-panel-body">
            Ask about digit patterns, volatility trends, or stake sizing. Full AI responses will
            connect here once trading is live.
          </p>
        </aside>
      )}

      {ui.chatOpen && (
        <aside className="dash-floating-panel dash-floating-panel--chat">
          <div className="dash-floating-panel-head">
            <strong>Support Chat</strong>
            <button type="button" aria-label="Close chat" onClick={() => ui.setChatOpen(false)}>
              ×
            </button>
          </div>
          <p className="dash-floating-panel-body">
            Support chat is ready. Send a message once your account is connected.
          </p>
        </aside>
      )}
    </div>
  );
}
