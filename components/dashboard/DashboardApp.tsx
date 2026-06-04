"use client";

import { useEffect, useRef, useState } from "react";
import { ChatAssistant } from "./ChatAssistant";
import { ChartToolbar } from "./ChartToolbar";
import { DashModal } from "./DashModal";
import { DashboardChart, type DashboardChartHandle } from "./DashboardChart";
import { DashboardHeader } from "./DashboardHeader";
import { DigitStats } from "./DigitStats";
import { MobileDashTabs, type MobileDashView } from "./MobileDashTabs";
import { PositionsPanel } from "./PositionsPanel";
import { TradePanel, TradePanelActions } from "./TradePanel";
import { useDashboardUi } from "@/hooks/useDashboardUi";
import { useDerivMarket } from "@/hooks/useDerivMarket";
import { useTradingPortfolio } from "@/hooks/useTradingPortfolio";
import {
  DEFAULT_CHART_SETTINGS,
  type ChartSettings,
  type ChartTimeframe,
} from "@/lib/dashboard/chart-settings";
import type { SessionUser } from "@/lib/auth/types";

type SideTab = "open" | "closed" | "transactions";
type TradeMode = "auto" | "manual";
type TradeType = "even-odd" | "match" | "over-under";

type DashboardAppProps = {
  user: SessionUser;
};

function userInitial(user: SessionUser) {
  const source = user.name.trim() || user.email;
  return source.charAt(0).toUpperCase();
}

export function DashboardApp({ user }: DashboardAppProps) {
  const [sideTab, setSideTab] = useState<SideTab>("open");
  const [tradeMode, setTradeMode] = useState<TradeMode>("auto");
  const [tradeType, setTradeType] = useState<TradeType>("even-odd");
  const [stake, setStake] = useState(10);
  const [targetProfit, setTargetProfit] = useState(9.52);
  const [stopLoss, setStopLoss] = useState(10);
  const [multiplier, setMultiplier] = useState(2);
  const [amountMode, setAmountMode] = useState<"stake" | "payout">("stake");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileView, setMobileView] = useState<MobileDashView>("trade");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
    const mq = window.matchMedia("(max-width: 900px)");
    const applyLayout = () => {
      if (mq.matches) {
        setLeftOpen(false);
        setRightOpen(true);
      }
    };
    applyLayout();
    mq.addEventListener("change", applyLayout);
    return () => mq.removeEventListener("change", applyLayout);
  }, []);

  useEffect(() => {
    if (ui.activeNav === "history") {
      setLeftOpen(true);
      setSideTab("closed");
      setMobileView("positions");
    }
    if (ui.activeNav === "chat") {
      ui.setChatOpen(true);
    }
    if (ui.activeNav === "hub") {
      setMobileView("trade");
    }
  }, [ui.activeNav]); // eslint-disable-line react-hooks/exhaustive-deps

  const formatPrice = (value: number) =>
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  useEffect(() => {
    if (price > 0) {
      portfolio.settleExpired(price);
    }
  }, [price, portfolio.settleExpired]);

  const prevClosedRef = useRef(0);
  useEffect(() => {
    if (portfolio.closedPositions.length > prevClosedRef.current) {
      const latest = portfolio.closedPositions[0];
      ui.pushNotification(
        latest.profit > 0 ? "Trade won" : "Trade lost",
        `${latest.displayName} ${latest.direction} — ${latest.profit >= 0 ? "+" : ""}${latest.profit.toFixed(2)} USD`,
      );
    }
    prevClosedRef.current = portfolio.closedPositions.length;
  }, [portfolio.closedPositions, ui]);

  const payoutPreview = stake * portfolio.payoutRate;
  const canTrade =
    tradeType === "even-odd" && stake > 0 && stake <= portfolio.balance && !portfolio.placing;

  const handleBuy = (direction: "even" | "odd") => {
    if (!canTrade || price <= 0) return;

    const result = portfolio.placeTrade({
      direction,
      stake,
      symbol,
      displayName,
      entryPrice: price,
      targetProfit,
      stopLoss,
    });

    if (result.ok) {
      setLeftOpen(true);
      setSideTab("open");
      setMobileView("positions");
      ui.pushNotification(
        `${direction === "even" ? "Even" : "Odd"} contract placed`,
        `$${stake.toFixed(2)} stake on ${displayName}. Settles in 3 seconds.`,
      );
      if (ui.soundOn) {
        try {
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = direction === "even" ? 520 : 620;
          gain.gain.value = 0.04;
          osc.start();
          osc.stop(ctx.currentTime + 0.08);
        } catch {
          /* ignore audio errors */
        }
      }
    } else {
      ui.pushNotification("Trade failed", result.error);
    }
  };

  const handleTimeframeChange = (timeframe: ChartTimeframe) => {
    setChartSettings((prev) => ({ ...prev, timeframe }));
    setTimeframe(timeframe);
  };

  const handleChartSettingsChange = (patch: Partial<ChartSettings>) => {
    setChartSettings((prev) => ({ ...prev, ...patch }));
  };

  const changeSign = priceChange >= 0 ? "+" : "-";
  const changeColorClass = priceChange >= 0 ? "dash-price-change--up" : "dash-price-change--down";

  return (
    <div
      className={`dash dash--${ui.theme}${ui.aiOpen ? " dash--ai-open" : ""}${mobileNavOpen ? " dash--mobile-nav-open" : ""}`}
    >
      <DashboardHeader
        theme={ui.theme}
        soundOn={ui.soundOn}
        balance={portfolio.balance}
        userName={user.name}
        userEmail={user.email}
        userInitial={userInitial(user)}
        notifications={ui.notifications}
        notifOpen={ui.notifOpen}
        accountOpen={ui.accountOpen}
        profileOpen={ui.profileOpen}
        aiOpen={ui.aiOpen}
        mobileNavOpen={mobileNavOpen}
        activeNav={ui.activeNav}
        onNav={ui.setActiveNav}
        onToggleTheme={ui.toggleTheme}
        onToggleSound={ui.toggleSound}
        onToggleNotif={() => ui.setNotifOpen((open) => !open)}
        onClearNotifications={ui.clearNotifications}
        onToggleAccount={() => ui.setAccountOpen((open) => !open)}
        onToggleProfile={() => ui.setProfileOpen((open) => !open)}
        onToggleMobileNav={() => setMobileNavOpen((open) => !open)}
        onCloseMobileNav={() => setMobileNavOpen(false)}
        onToggleAi={() => {
          ui.setChatOpen(true);
          ui.setAiOpen(true);
        }}
        onOpenModal={ui.setModal}
      />

      <div className="dash-body">
        <aside
          className={`dash-side${leftOpen ? "" : " is-collapsed"}${mobileView === "positions" ? " dash-mobile-active" : ""}`}
        >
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

        <div
          className={`dash-mobile-trading${mobileView === "trade" ? " dash-mobile-active" : ""}`}
        >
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
            <TradePanel
              tradeMode={tradeMode}
              tradeType={tradeType}
              amountMode={amountMode}
              stake={stake}
              targetProfit={targetProfit}
              stopLoss={stopLoss}
              multiplier={multiplier}
              payoutPreview={payoutPreview}
              placing={portfolio.placing}
              balance={portfolio.balance}
              onTradeModeChange={setTradeMode}
              onTradeTypeChange={setTradeType}
              onAmountModeChange={setAmountMode}
              onStakeChange={(value) => {
                setStake(value);
                setTargetProfit(Math.round(value * portfolio.payoutRate * 100) / 100);
                setStopLoss(value);
              }}
              onTargetProfitChange={setTargetProfit}
              onStopLossChange={setStopLoss}
              onMultiplierChange={setMultiplier}
            />
          </div>

          <TradePanelActions
            payoutPreview={payoutPreview}
            placing={portfolio.placing}
            canTrade={canTrade}
            onBuyEven={() => handleBuy("even")}
            onBuyOdd={() => handleBuy("odd")}
          />
        </aside>
        </div>
      </div>

      <MobileDashTabs
        active={mobileView}
        openCount={portfolio.openPositions.length}
        onChange={setMobileView}
      />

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

      <ChatAssistant
        open={ui.chatOpen}
        onClose={() => ui.setChatOpen(false)}
        displayName={displayName}
        price={price}
        lastDigit={lastDigit}
        digitStats={digitStats}
      />

      {ui.aiOpen && !ui.chatOpen && (
        <aside className="dash-floating-panel dash-floating-panel--ai">
          <div className="dash-floating-panel-head">
            <strong>AI Assistant</strong>
            <button type="button" aria-label="Close AI panel" onClick={() => ui.setAiOpen(false)}>
              ×
            </button>
          </div>
          <p className="dash-floating-panel-body">
            Open the chat panel for the full Pass Trades AI experience with live digit analysis.
          </p>
        </aside>
      )}
    </div>
  );
}
