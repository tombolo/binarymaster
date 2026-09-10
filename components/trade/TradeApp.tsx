"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AiSignalsPanel } from "./AiSignalsPanel";
import { ChatAssistant } from "./ChatAssistant";
import { ChartMarketBar } from "./ChartMarketBar";
import { ChartToolbar } from "./ChartToolbar";
import { DashModal } from "./DashModal";
import { TradeChart, type TradeChartHandle } from "./TradeChart";
import { TradeHeader } from "./TradeHeader";
import { DigitStats } from "./DigitStats";
import { MobileDashTabs, type MobileDashView } from "./MobileDashTabs";
import { PositionsPanel } from "./PositionsPanel";
import { TradePanel, TradePanelActions } from "./TradePanel";
import { useAiMarketScan } from "@/hooks/useAiMarketScan";
import { useTradeUi } from "@/hooks/useTradeUi";
import { useMobileDashLayout } from "@/hooks/useMobileDashLayout";
import { useDerivMarket } from "@/hooks/useDerivMarket";
import { TICK_DURATION_MS, useTradingPortfolio } from "@/hooks/useTradingPortfolio";
import { useContractPayouts } from "@/hooks/useContractPayouts";
import { DEFAULT_TRADE_BARRIERS, type TradeBarriers } from "@/lib/deriv/contracts";
import type { TradeSignal } from "@/lib/trade/ai-signals";
import { DEFAULT_DURATION_TICKS } from "@/lib/deriv/proposal";
import type { ContractQuote } from "@/lib/deriv/proposal";
import {
  DEFAULT_CHART_SETTINGS,
  type ChartSettings,
  type ChartTimeframe,
} from "@/lib/trade/chart-settings";
import type { SessionUser } from "@/lib/auth/types";
import type { Position } from "@/lib/trade/portfolio";
import type { DashTheme } from "@/lib/trade/theme-preference";

type SideTab = "open" | "closed" | "transactions";
type TradeMode = "auto" | "manual";
type TradeType = "even-odd" | "match" | "over-under";
type TradeNav = "hub" | "deposit" | "withdraw" | "history" | "chat";

const TRADE_DIRECTIONS: Record<TradeType, { primary: Position["direction"]; secondary: Position["direction"] }> = {
  "even-odd": { primary: "even", secondary: "odd" },
  match: { primary: "match", secondary: "differ" },
  "over-under": { primary: "over", secondary: "under" },
};

const TRADE_DIRECTION_LABELS: Record<Position["direction"], string> = {
  even: "Even",
  odd: "Odd",
  match: "Match",
  differ: "Differ",
  over: "Over",
  under: "Under",
};

type TradeAppProps = {
  user: SessionUser;
  winRatePercent?: number;
  initialTheme?: DashTheme;
};

function userInitial(user: SessionUser) {
  const source = user.name.trim() || user.email;
  return source.charAt(0).toUpperCase();
}

export function TradeApp({ user, winRatePercent = 0, initialTheme = "dark" }: TradeAppProps) {
  const [sideTab, setSideTab] = useState<SideTab>("open");
  const [tradeMode, setTradeMode] = useState<TradeMode>("auto");
  const [tradeType, setTradeType] = useState<TradeType>("even-odd");
  const [stake, setStake] = useState(10);
  const [targetProfit, setTargetProfit] = useState(9.52);
  const [stopLoss, setStopLoss] = useState(10);
  const [multiplier, setMultiplier] = useState(2);
  const [amountMode, setAmountMode] = useState<"stake" | "payout">("stake");
  const [tradeBarriers, setTradeBarriers] = useState<TradeBarriers>(DEFAULT_TRADE_BARRIERS);
  const [contractDurationTicks, setContractDurationTicks] = useState(DEFAULT_DURATION_TICKS);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileView, setMobileView] = useState<MobileDashView>("trade");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [chartSettings, setChartSettings] = useState<ChartSettings>(DEFAULT_CHART_SETTINGS);
  const chartRef = useRef<TradeChartHandle>(null);
  const dashRef = useRef<HTMLDivElement>(null);
  const [autoTradeDirection, setAutoTradeDirection] = useState<Position["direction"] | null>(null);
  const autoTradeDirectionRef = useRef<Position["direction"] | null>(null);
  const autoTradeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSignalRef = useRef<TradeSignal | null>(null);
  const pendingBotRef = useRef<TradeSignal | null>(null);
  const executeSingleTradeRef = useRef<typeof executeSingleTrade | null>(null);
  const scheduleNextAutoTradeRef = useRef<(direction: Position["direction"]) => void | null>(null);

  const ui = useTradeUi(initialTheme);
  const portfolio = useTradingPortfolio(winRatePercent);
  const [mpesaConfigured, setMpesaConfigured] = useState(false);
  const [mpesaEnv, setMpesaEnv] = useState<"sandbox" | "production">("production");
  const [mpesaKesPerUsd, setMpesaKesPerUsd] = useState(130);
  const [accountMpesaPhone, setAccountMpesaPhone] = useState<string | null>(null);
  const [executingSignalId, setExecutingSignalId] = useState<string | null>(null);
  const [loadingBot, setLoadingBot] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profileRes = await fetch("/api/account/profile", { credentials: "include" });
        if (profileRes.ok) {
          const profile = (await profileRes.json()) as { phone?: string | null };
          if (!cancelled) setAccountMpesaPhone(profile.phone ?? null);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/payments/mpesa/config");
        const data = (await res.json()) as {
          configured?: boolean;
          env?: "sandbox" | "production";
          kesPerUsd?: number;
        };
        if (cancelled) return;
        setMpesaConfigured(Boolean(data.configured));
        if (data.env === "sandbox" || data.env === "production") {
          setMpesaEnv(data.env);
        }
        if (typeof data.kesPerUsd === "number" && data.kesPerUsd > 0) {
          setMpesaKesPerUsd(data.kesPerUsd);
        }
      } catch {
        if (!cancelled) setMpesaConfigured(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useMobileDashLayout(dashRef, {
    onMobile: () => {
      setLeftOpen(false);
      setRightOpen(true);
    },
  });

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
    subscribeContractQuote,
    scanMarketTickPrices,
  } = useDerivMarket(chartSettings.timeframe);

  const aiScan = useAiMarketScan({
    markets,
    scanMarket: scanMarketTickPrices,
  });

  const contractQuotes = useContractPayouts({
    symbol,
    stake,
    durationTicks: contractDurationTicks,
    tradeType,
    barriers: tradeBarriers,
    primaryDirection: TRADE_DIRECTIONS[tradeType].primary,
    secondaryDirection: TRADE_DIRECTIONS[tradeType].secondary,
    subscribeContractQuote,
    enabled: status === "connected" && stake > 0,
  });

  const connectedNotifiedRef = useRef(false);

  useEffect(() => {
    if (status === "connected" && !connectedNotifiedRef.current) {
      connectedNotifiedRef.current = true;
      ui.pushNotification("Market connected", `Live stream active on ${displayName}`);
    }
  }, [status, displayName, ui]);

  const handleTradeNav = useCallback(
    (nav: TradeNav) => {
      ui.setActiveNav(nav);
      switch (nav) {
        case "hub":
          setMobileView("trade");
          ui.setChatOpen(false);
          ui.setAiOpen(false);
          aiScan.reset();
          break;
        case "history":
          setLeftOpen(true);
          setSideTab("closed");
          setMobileView("positions");
          break;
        case "chat":
          ui.setChatOpen(true);
          ui.setAiOpen(false);
          break;
        case "deposit":
          ui.setModal("deposit");
          break;
        case "withdraw":
          ui.setModal("withdraw");
          break;
      }
    },
    [aiScan.reset, ui.setActiveNav, ui.setAiOpen, ui.setChatOpen, ui.setModal],
  );

  const handleCloseChat = useCallback(() => {
    ui.setChatOpen(false);
    ui.setActiveNav("hub");
  }, [ui.setActiveNav, ui.setChatOpen]);

  const handleCloseAi = useCallback(() => {
    ui.setAiOpen(false);
    aiScan.reset();
    setLoadingBot(false);
    pendingBotRef.current = null;
  }, [aiScan.reset, ui.setAiOpen]);

  const handleToggleAi = useCallback(() => {
    ui.setChatOpen(false);
    ui.setAiOpen((open) => {
      if (open) {
        aiScan.reset();
        setLoadingBot(false);
        pendingBotRef.current = null;
      }
      return !open;
    });
    ui.setActiveNav("hub");
  }, [aiScan.reset, ui.setAiOpen, ui.setChatOpen, ui.setActiveNav]);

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
      if (!autoTradeDirectionRef.current) {
        const latest = portfolio.closedPositions[0];
        ui.pushNotification(
          latest.profit > 0 ? "Trade won" : "Trade lost",
          `${latest.displayName} ${latest.direction} — ${latest.profit >= 0 ? "+" : ""}${latest.profit.toFixed(2)} USD`,
        );
      }
    }
    prevClosedRef.current = portfolio.closedPositions.length;
  }, [portfolio.closedPositions, ui]);

  const stopAutoTrade = useCallback(
    (message?: string) => {
      if (autoTradeTimerRef.current) {
        clearTimeout(autoTradeTimerRef.current);
        autoTradeTimerRef.current = null;
      }
      autoTradeDirectionRef.current = null;
      setAutoTradeDirection(null);
      if (message) {
        ui.pushNotification("Auto trade stopped", message);
      }
    },
    [ui.pushNotification],
  );

  useEffect(() => {
    if (tradeMode === "manual") {
      stopAutoTrade();
    }
  }, [tradeMode, stopAutoTrade]);

  const prevTradeTypeRef = useRef(tradeType);
  useEffect(() => {
    if (prevTradeTypeRef.current === tradeType) return;
    prevTradeTypeRef.current = tradeType;
    if (autoTradeDirectionRef.current) {
      stopAutoTrade();
    }
  }, [tradeType, stopAutoTrade]);

  useEffect(
    () => () => {
      if (autoTradeTimerRef.current) {
        clearTimeout(autoTradeTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (contractQuotes.primary.loading || stake <= 0) return;
    setTargetProfit(Math.round(contractQuotes.primary.profitAmount * 100) / 100);
  }, [
    contractQuotes.primary.loading,
    contractQuotes.primary.profitAmount,
    tradeType,
    tradeBarriers.matchDigit,
    tradeBarriers.overUnderBarrier,
    contractDurationTicks,
  ]);

  const quoteReady = (quote: typeof contractQuotes.primary) =>
    !quote.loading && !quote.error && quote.payoutTotal > quote.askPrice;

  const canTradeBase =
    portfolio.balanceReady &&
    stake > 0 &&
    stake <= portfolio.balance &&
    !portfolio.placing;

  const canTradePrimary = canTradeBase && quoteReady(contractQuotes.primary);
  const canTradeSecondary = canTradeBase && quoteReady(contractQuotes.secondary);

  const handleSelectAccount = (type: "demo" | "real") => {
    if (portfolio.accountType === type) {
      ui.setAccountOpen(false);
      ui.setProfileOpen(false);
      return;
    }
    portfolio.switchAccount(type);
    ui.setAccountOpen(false);
    ui.setProfileOpen(false);
    ui.pushNotification(
      type === "demo" ? "Demo account" : "Real account",
      `You are now trading on your ${type === "demo" ? "demo" : "real"} USD wallet.`,
    );
  };

  const handleResetDemoBalance = async () => {
    const result = await portfolio.resetDemoBalance();
    if (result.ok) {
      ui.pushNotification(
        "Demo balance reset",
        `Your demo account is restored to $${portfolio.demoStartingBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`,
      );
    } else {
      ui.pushNotification("Reset failed", result.error);
    }
  };

  const executeSingleTrade = useCallback(
    (
      direction: Position["direction"],
      options?: { notify?: boolean; revealPositions?: boolean },
    ): boolean => {
      const isPrimary = direction === TRADE_DIRECTIONS[tradeType].primary;
      if (price <= 0 || !(isPrimary ? canTradePrimary : canTradeSecondary)) return false;

      const quoteState = isPrimary ? contractQuotes.primary : contractQuotes.secondary;

      if (quoteState.error || quoteState.loading) {
        if (options?.notify !== false) {
          ui.pushNotification("Quote unavailable", quoteState.error ?? "Waiting for Deriv proposal");
        }
        return false;
      }

      const quote: ContractQuote = {
        proposalId: quoteState.proposalId,
        askPrice: quoteState.askPrice,
        payoutTotal: quoteState.payoutTotal,
        profitAmount: quoteState.profitAmount,
        profitPercent: quoteState.profitPercent,
        displayValue: null,
        spot: null,
      };

      const result = portfolio.placeTrade({
        direction,
        stake,
        symbol,
        displayName,
        entryPrice: price,
        targetProfit,
        stopLoss,
        quote,
        barriers: tradeBarriers,
        durationTicks: contractDurationTicks,
      });

      if (result.ok) {
        if (options?.revealPositions !== false) {
          setLeftOpen(true);
          setSideTab("open");
          setMobileView("positions");
        }
        if (options?.notify) {
          ui.pushNotification(
            `${TRADE_DIRECTION_LABELS[direction]} contract placed`,
            `$${stake.toFixed(2)} stake → $${quote.payoutTotal.toFixed(2)} payout on ${displayName}.`,
          );
          if (ui.soundOn) {
            try {
              const ctx = new AudioContext();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.frequency.value = isPrimary ? 520 : 620;
              gain.gain.value = 0.04;
              osc.start();
              osc.stop(ctx.currentTime + 0.08);
            } catch {
              /* ignore audio errors */
            }
          }
        }
        return true;
      }

      if (options?.notify !== false) {
        ui.pushNotification("Trade failed", result.error);
      }
      return false;
    },
    [
      canTradePrimary,
      canTradeSecondary,
      contractDurationTicks,
      contractQuotes.primary,
      contractQuotes.secondary,
      displayName,
      portfolio,
      price,
      stake,
      stopLoss,
      symbol,
      targetProfit,
      tradeBarriers,
      tradeType,
      ui,
    ],
  );

  useEffect(() => {
    executeSingleTradeRef.current = executeSingleTrade;
  }, [executeSingleTrade]);

  const handleExecuteSignal = useCallback(
    (signal: TradeSignal) => {
      if (!canTradeBase) {
        ui.pushNotification("Cannot trade", "Check your balance and stake amount.");
        return;
      }

      setExecutingSignalId(signal.id);
      pendingBotRef.current = null;
      pendingSignalRef.current = signal;

      if (signal.symbol !== symbol) {
        selectMarket(signal.symbol);
        ui.pushNotification("Loading market", `Switching to ${signal.displayName}…`);
      }

      setTradeType(signal.tradeType);
      setTradeBarriers((prev) => ({
        matchDigit: signal.matchDigit ?? prev.matchDigit,
        overUnderBarrier: signal.overUnderBarrier ?? prev.overUnderBarrier,
      }));
    },
    [canTradeBase, selectMarket, symbol, ui],
  );

  const handleLoadScannerBot = useCallback(
    (signal: TradeSignal) => {
      if (!canTradeBase) {
        ui.pushNotification("Cannot trade", "Check your balance and stake amount.");
        return;
      }

      setTradeMode("auto");
      setLoadingBot(true);
      setExecutingSignalId(signal.id);
      pendingSignalRef.current = null;
      pendingBotRef.current = signal;

      if (signal.symbol !== symbol) {
        selectMarket(signal.symbol);
        ui.pushNotification("Loading scanner bot", `Switching to ${signal.displayName}…`);
      }

      setTradeType(signal.tradeType);
      setTradeBarriers((prev) => ({
        matchDigit: signal.matchDigit ?? prev.matchDigit,
        overUnderBarrier: signal.overUnderBarrier ?? prev.overUnderBarrier,
      }));
    },
    [canTradeBase, selectMarket, symbol, ui],
  );

  useEffect(() => {
    const signal = pendingSignalRef.current;
    if (!signal || executingSignalId !== signal.id) return;
    if (signal.symbol !== symbol || loadingHistory || status !== "connected") return;

    const isPrimary = signal.direction === TRADE_DIRECTIONS[tradeType].primary;
    const ready = isPrimary ? canTradePrimary : canTradeSecondary;
    if (!ready) return;

    pendingSignalRef.current = null;
    const placed = executeSingleTrade(signal.direction, { notify: true, revealPositions: true });
    setExecutingSignalId(null);

    if (placed) {
      ui.setAiOpen(false);
      aiScan.reset();
      ui.pushNotification(
        "AI signal executed",
        `${signal.label} on ${signal.displayName} at $${stake.toFixed(2)} stake.`,
      );
    } else {
      ui.pushNotification("Signal failed", "Could not place the trade. Try again after quotes load.");
    }
  }, [
    aiScan.reset,
    canTradePrimary,
    canTradeSecondary,
    executeSingleTrade,
    executingSignalId,
    loadingHistory,
    stake,
    status,
    symbol,
    tradeType,
    ui,
  ]);

  useEffect(() => {
    const signal = pendingBotRef.current;
    if (!signal || executingSignalId !== signal.id || !loadingBot) return;
    if (signal.symbol !== symbol || loadingHistory || status !== "connected") return;

    const isPrimary = signal.direction === TRADE_DIRECTIONS[tradeType].primary;
    const ready = isPrimary ? canTradePrimary : canTradeSecondary;
    if (!ready) return;

    pendingBotRef.current = null;
    stopAutoTrade();

    autoTradeDirectionRef.current = signal.direction;
    setAutoTradeDirection(signal.direction);

    const placed = executeSingleTrade(signal.direction, { notify: false, revealPositions: true });
    setExecutingSignalId(null);
    setLoadingBot(false);

    if (!placed) {
      stopAutoTrade();
      ui.pushNotification("Bot failed to start", "Could not place the first trade. Try again.");
      return;
    }

    scheduleNextAutoTradeRef.current?.(signal.direction);
    ui.setAiOpen(false);
    aiScan.reset();
    ui.pushNotification(
      "Deep scanner bot loaded",
      `Auto-trading ${signal.label} on ${signal.displayName} at $${stake.toFixed(2)}. Tap the same side button to stop.`,
    );
  }, [
    aiScan.reset,
    canTradePrimary,
    canTradeSecondary,
    executeSingleTrade,
    executingSignalId,
    loadingBot,
    loadingHistory,
    stake,
    status,
    stopAutoTrade,
    symbol,
    tradeType,
    ui,
  ]);

  // Define scheduleNextAutoTrade without useCallback to avoid stale closure in recursion
  const scheduleNextAutoTrade = (direction: Position["direction"]) => {
    const delay = contractDurationTicks * TICK_DURATION_MS + 80;

    autoTradeTimerRef.current = setTimeout(() => {
      autoTradeTimerRef.current = null;

      if (autoTradeDirectionRef.current !== direction) return;
      if (tradeMode !== "auto") return;

      if (!executeSingleTradeRef.current?.(direction, { notify: false, revealPositions: false })) {
        stopAutoTrade("Trade could not be placed.");
        return;
      }

      scheduleNextAutoTradeRef.current?.(direction);
    }, delay);
  };

  // Update ref so recursive calls get latest version
  useEffect(() => {
    scheduleNextAutoTradeRef.current = scheduleNextAutoTrade;
  }, [scheduleNextAutoTrade, contractDurationTicks, tradeMode]);

  const handleBuy = (direction: Position["direction"]) => {
    if (tradeMode === "manual") {
      executeSingleTrade(direction, { notify: true, revealPositions: true });
      return;
    }

    if (autoTradeDirectionRef.current === direction) {
      stopAutoTrade("You stopped auto trading.");
      return;
    }

    stopAutoTrade();

    const isPrimary = direction === TRADE_DIRECTIONS[tradeType].primary;
    if (!(isPrimary ? canTradePrimary : canTradeSecondary)) return;

    autoTradeDirectionRef.current = direction;
    setAutoTradeDirection(direction);

    if (!executeSingleTrade(direction, { notify: false, revealPositions: true })) {
      stopAutoTrade();
      return;
    }

    ui.pushNotification(
      "Auto trade started",
      `Repeating ${TRADE_DIRECTION_LABELS[direction]} every ${contractDurationTicks} tick${contractDurationTicks === 1 ? "" : "s"}. Tap the same button to stop.`,
    );
    scheduleNextAutoTrade(direction);
  };

  const handleTimeframeChange = (timeframe: ChartTimeframe) => {
    setChartSettings((prev) => ({ ...prev, timeframe }));
    setTimeframe(timeframe);
  };

  const handleChartSettingsChange = (patch: Partial<ChartSettings>) => {
    setChartSettings((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div
      ref={dashRef}
      className={`dash dash--${ui.theme}${ui.aiOpen ? " dash--ai-open" : ""}${mobileNavOpen ? " dash--mobile-nav-open" : ""}`}
    >
      <TradeHeader
        theme={ui.theme}
        soundOn={ui.soundOn}
        accountType={portfolio.accountType}
        balance={portfolio.balance}
        demoBalance={portfolio.demoBalance}
        realBalance={portfolio.realBalance}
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
        onNav={handleTradeNav}
        onToggleTheme={ui.toggleTheme}
        onToggleSound={ui.toggleSound}
        onToggleNotif={() => ui.setNotifOpen((open) => !open)}
        onClearNotifications={ui.clearNotifications}
        onToggleAccount={() => ui.setAccountOpen((open) => !open)}
        onSelectAccount={handleSelectAccount}
        onResetDemoBalance={() => void handleResetDemoBalance()}
        resettingDemo={portfolio.resettingDemo}
        demoStartingBalance={portfolio.demoStartingBalance}
        onProfileOpenChange={ui.setProfileOpen}
        onToggleMobileNav={() => setMobileNavOpen((open) => !open)}
        onCloseMobileNav={() => setMobileNavOpen(false)}
        onToggleAi={handleToggleAi}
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
              autoTrading={autoTradeDirection !== null}
            />
          </div>
        </aside>

        <div
          className={`dash-mobile-trading${mobileView === "trade" ? " dash-mobile-active" : ""}`}
        >
        <main className="dash-center">
          <div className="dash-chart-area">
            <div className={`dash-chart-wrap${chartSettings.drawMode ? " is-draw-mode" : ""}`}>
              <ChartMarketBar
                markets={markets}
                symbol={symbol}
                displayName={displayName}
                status={status}
                error={error}
                price={price}
                priceChange={priceChange}
                priceChangePct={priceChangePct}
                marketOpen={marketOpen}
                onMarketOpenChange={setMarketOpen}
                onSelectMarket={selectMarket}
                formatPrice={formatPrice}
              />
              <ChartToolbar
                settings={chartSettings}
                disabled={loadingHistory || status !== "connected"}
                onTimeframeChange={handleTimeframeChange}
                onSettingsChange={handleChartSettingsChange}
                onDownload={() => chartRef.current?.downloadPng()}
              />
              <TradeChart
                ref={chartRef}
                chartData={chartData}
                settings={chartSettings}
                symbol={symbol}
                theme={ui.theme}
                loading={loadingHistory}
              />
              <DigitStats stats={digitStats} lastDigit={lastDigit} theme={ui.theme} />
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

          <div className="dash-trade-inner" tabIndex={-1}>
            <TradePanel
              tradeMode={tradeMode}
              tradeType={tradeType}
              amountMode={amountMode}
              stake={stake}
              targetProfit={targetProfit}
              stopLoss={stopLoss}
              multiplier={multiplier}
              placing={portfolio.placing}
              balance={portfolio.balance}
              onTradeModeChange={setTradeMode}
              onTradeTypeChange={setTradeType}
              tradeBarriers={tradeBarriers}
              onMatchDigitChange={(digit) =>
                setTradeBarriers((prev) => ({ ...prev, matchDigit: digit }))
              }
              onOverUnderBarrierChange={(barrier) =>
                setTradeBarriers((prev) => ({ ...prev, overUnderBarrier: barrier }))
              }
              contractDurationTicks={contractDurationTicks}
              onContractDurationChange={setContractDurationTicks}
              onAmountModeChange={setAmountMode}
              onStakeChange={(value) => {
                setStake(value);
                if (!contractQuotes.primary.loading && stake > 0) {
                  setTargetProfit(
                    Math.round(value * (contractQuotes.primary.profitPercent / 100) * 100) / 100,
                  );
                }
                setStopLoss(value);
              }}
              onTargetProfitChange={setTargetProfit}
              onStopLossChange={setStopLoss}
              onMultiplierChange={setMultiplier}
            />
          </div>

          <TradePanelActions
            tradeType={tradeType}
            primaryQuote={contractQuotes.primary}
            secondaryQuote={contractQuotes.secondary}
            placing={portfolio.placing}
            tradeMode={tradeMode}
            autoTradeDirection={autoTradeDirection}
            canTradePrimary={canTradePrimary}
            canTradeSecondary={canTradeSecondary}
            onBuyPrimary={() => handleBuy(TRADE_DIRECTIONS[tradeType].primary)}
            onBuySecondary={() => handleBuy(TRADE_DIRECTIONS[tradeType].secondary)}
          />
        </aside>
        </div>
      </div>

      <MobileDashTabs
        active={mobileView}
        openCount={portfolio.openPositions.length}
        onChange={(view) => {
          setMobileView(view);
          if (view === "trade") {
            ui.setActiveNav("hub");
          }
        }}
      />

      {ui.modal && (
        <DashModal
          type={ui.modal}
          mpesaConfigured={mpesaConfigured}
          mpesaEnv={mpesaEnv}
          kesPerUsd={mpesaKesPerUsd}
          mpesaPhone={accountMpesaPhone}
          withdrawalsLocked={portfolio.withdrawalsLocked}
          onClose={() => {
            ui.setModal(null);
            if (ui.activeNav === "deposit" || ui.activeNav === "withdraw") {
              ui.setActiveNav("hub");
            }
          }}
          onMpesaDeposit={async (input) => {
            const result = await portfolio.depositViaMpesa(input);
            if (result.ok) {
              ui.pushNotification(
                "Deposit successful",
                `KSh ${result.amountKes.toLocaleString()} → $${result.amountUsd.toFixed(2)} USD credited.${
                  result.mpesaReceiptNumber ? ` Receipt ${result.mpesaReceiptNumber}.` : ""
                }`,
              );
              ui.setNotifOpen(true);
            } else {
              const cancelled = /cancel/i.test(result.error);
              ui.pushNotification(
                cancelled ? "Payment cancelled" : "Deposit failed",
                result.error,
              );
              ui.setNotifOpen(true);
            }
            return result;
          }}
          onWithdraw={async (input) => {
            const result = await portfolio.withdrawReal(input);
            if (result.ok) {
              ui.pushNotification("Withdrawal submitted", result.message);
              ui.setNotifOpen(true);
            } else {
              ui.pushNotification("Withdrawal failed", result.error);
              ui.setNotifOpen(true);
            }
            return result;
          }}
        />
      )}

      <AiSignalsPanel
        open={ui.aiOpen}
        onClose={handleCloseAi}
        theme={ui.theme}
        currentSymbol={symbol}
        bestSignal={aiScan.bestSignal}
        signals={aiScan.signals}
        scanning={aiScan.scanning}
        progress={aiScan.progress}
        error={aiScan.error}
        scannedAt={aiScan.scannedAt}
        canExecute={canTradeBase}
        stake={stake}
        onStakeChange={setStake}
        onDeepScan={(type) => {
          if (status !== "connected") {
            ui.pushNotification("Not connected", "Wait for the market stream to connect.");
            return;
          }
          void aiScan.runScan(type);
        }}
        onLoadBot={handleLoadScannerBot}
        onExecuteOnce={handleExecuteSignal}
        executingId={executingSignalId}
        loadingBot={loadingBot}
      />

      <ChatAssistant
        open={ui.chatOpen}
        onClose={handleCloseChat}
        theme={ui.theme}
        displayName={displayName}
        price={price}
        lastDigit={lastDigit}
        digitStats={digitStats}
      />
    </div>
  );
}
