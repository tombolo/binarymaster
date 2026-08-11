"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChartTimeframe } from "@/lib/trade/chart-settings";
import { timeframeToGranularity } from "@/lib/trade/chart-settings";
import { parseDerivCandles, updateCandleWithTick } from "@/lib/deriv/candles";
import { DEFAULT_SYMBOL, TICK_ANALYSIS_COUNT } from "@/lib/deriv/config";
import { analyzeDigitStats, emptyDigitStats, getLastDigit } from "@/lib/deriv/digits";
import { directionToContract, type TradeBarriers } from "@/lib/deriv/contracts";
import type { ContractQuote } from "@/lib/deriv/proposal";
import { parseVolatilityMarkets } from "@/lib/deriv/symbols";
import type { Position } from "@/lib/trade/portfolio";
import type { CandlePoint, ChartDisplayData, ChartPoint, DerivMarket } from "@/lib/deriv/types";
import { DerivProxyClient } from "@/lib/deriv/proxy-client";

function toChartPoints(prices: number[], times: number[]): ChartPoint[] {
  const length = Math.min(prices.length, times.length);
  const points: ChartPoint[] = [];

  for (let i = 0; i < length; i++) {
    points.push({ time: times[i], value: prices[i] });
  }

  return points;
}

function trimTickWindow(prices: number[], times: number[]) {
  if (prices.length <= TICK_ANALYSIS_COUNT) return { prices, times };
  return {
    prices: prices.slice(-TICK_ANALYSIS_COUNT),
    times: times.slice(-TICK_ANALYSIS_COUNT),
  };
}

export function useDerivMarket(initialTimeframe: ChartTimeframe = "tick") {
  const clientRef = useRef<DerivProxyClient | null>(null);
  const pricesRef = useRef<number[]>([]);
  const timesRef = useRef<number[]>([]);
  const candlesRef = useRef<CandlePoint[]>([]);
  const granularityRef = useRef<number | null>(timeframeToGranularity(initialTimeframe));
  const unsubscribeTicksRef = useRef<(() => void) | null>(null);
  const symbolRef = useRef(DEFAULT_SYMBOL);
  const displayNameRef = useRef("Volatility 10 (1s) Index");
  const timeframeRef = useRef<ChartTimeframe>(initialTimeframe);
  const wasConnectedRef = useRef(false);
  const marketsReadyRef = useRef(false);

  const [markets, setMarkets] = useState<DerivMarket[]>([]);
  const [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [displayName, setDisplayName] = useState("Volatility 10 (1s) Index");
  const [timeframe, setTimeframeState] = useState<ChartTimeframe>(initialTimeframe);
  const [status, setStatus] = useState<"connecting" | "connected" | "reconnecting" | "error">(
    "connecting",
  );
  const [error, setError] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [price, setPrice] = useState(0);
  const [priceChange, setPriceChange] = useState(0);
  const [priceChangePct, setPriceChangePct] = useState(0);
  const [chartData, setChartData] = useState<ChartDisplayData>({ mode: "line", points: [] });
  const [digitStats, setDigitStats] = useState(emptyDigitStats());
  const [lastDigit, setLastDigit] = useState(0);
  const [recentTicks, setRecentTicks] = useState<number[]>([]);

  symbolRef.current = symbol;
  displayNameRef.current = displayName;
  timeframeRef.current = timeframe;

  const applyTickWindow = useCallback((prices: number[], times: number[]) => {
    const trimmed = trimTickWindow(prices, times);
    pricesRef.current = trimmed.prices;
    timesRef.current = trimmed.times;

    setDigitStats(analyzeDigitStats(trimmed.prices));

    const latest = trimmed.prices[trimmed.prices.length - 1] ?? 0;
    const open = trimmed.prices[0] ?? latest;
    setPrice(latest);
    setLastDigit(getLastDigit(latest));
    setPriceChange(latest - open);
    setPriceChangePct(open ? ((latest - open) / open) * 100 : 0);

    if (!granularityRef.current) {
      setChartData({ mode: "line", points: toChartPoints(trimmed.prices, trimmed.times) });
    }

    setRecentTicks(trimmed.prices.slice(-8));
  }, []);

  const applyCandles = useCallback((candles: CandlePoint[]) => {
    candlesRef.current = candles;
    setChartData({ mode: "candle", points: candles });

    const closes = candles.map((c) => c.close);
    if (closes.length === 0) return;

    const latest = closes[closes.length - 1];
    const open = closes[0];
    setPrice(latest);
    setLastDigit(getLastDigit(latest));
    setPriceChange(latest - open);
    setPriceChangePct(open ? ((latest - open) / open) * 100 : 0);
  }, []);

  const appendTick = useCallback(
    (quote: number, epoch: number) => {
      const prices = [...pricesRef.current, quote];
      const times = [...timesRef.current, epoch];
      applyTickWindow(prices, times);

      const granularity = granularityRef.current;
      if (granularity) {
        const updated = updateCandleWithTick(candlesRef.current, quote, epoch, granularity);
        applyCandles(updated);
      }
    },
    [applyCandles, applyTickWindow],
  );

  const loadSymbol = useCallback(
    async (nextSymbol: string, nextDisplayName: string, nextTimeframe: ChartTimeframe) => {
      const client = clientRef.current;
      if (!client) return;

      setLoadingHistory(true);
      setError(null);
      setRecentTicks([]);

      unsubscribeTicksRef.current?.();
      unsubscribeTicksRef.current = null;

      const granularity = timeframeToGranularity(nextTimeframe);
      granularityRef.current = granularity;

      try {
        await client.connect();
        await client.forgetAll();

        if (granularity) {
          const raw = await client.getCandleHistory(nextSymbol, granularity, 500, true);
          const candles = parseDerivCandles(raw);
          candlesRef.current = candles;
          applyCandles(candles);

          const tickHistory = await client.getTickHistory(nextSymbol, TICK_ANALYSIS_COUNT, true);
          applyTickWindow(tickHistory.prices, tickHistory.times);
        } else {
          candlesRef.current = [];
          const { prices, times } = await client.getTickHistory(nextSymbol, TICK_ANALYSIS_COUNT, true);
          applyTickWindow(prices, times);
        }

        const unsubscribe = await client.subscribeTicks(nextSymbol, (tick) => {
          appendTick(tick.quote, tick.epoch);
        });
        unsubscribeTicksRef.current = () => {
          void unsubscribe();
        };

        setSymbol(nextSymbol);
        setDisplayName(nextDisplayName);
        setTimeframeState(nextTimeframe);
        setStatus("connected");
        wasConnectedRef.current = true;
      } catch (err) {
        if (wasConnectedRef.current) {
          setStatus("reconnecting");
        } else {
          setStatus("error");
        }
        setError(err instanceof Error ? err.message : "Failed to load market data");
      } finally {
        setLoadingHistory(false);
      }
    },
    [appendTick, applyCandles, applyTickWindow],
  );

  const loadSymbolRef = useRef(loadSymbol);
  loadSymbolRef.current = loadSymbol;

  const restoreStream = useCallback(() => {
    void loadSymbolRef.current(
      symbolRef.current,
      displayNameRef.current,
      timeframeRef.current,
    );
  }, []);

  const bootstrapRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const client = new DerivProxyClient();
    clientRef.current = client;
    let cancelled = false;

    const bootstrap = async () => {
      setStatus("connecting");
      setError(null);
      await client.connect();

      const activeSymbols = await client.getActiveSymbols();
      if (cancelled) return;

      const volatilityMarkets = parseVolatilityMarkets(activeSymbols);
      setMarkets(volatilityMarkets);
      marketsReadyRef.current = volatilityMarkets.length > 0;

      const initial =
        volatilityMarkets.find((market) => market.symbol === DEFAULT_SYMBOL) ??
        volatilityMarkets[0];

      if (!initial) {
        throw new Error(await client.explainEmptyMarkets());
      }

      await loadSymbolRef.current(initial.symbol, initial.displayName, initialTimeframe);
    };

    bootstrapRef.current = bootstrap;

    const offConnection = client.onConnectionChange((connected) => {
      if (cancelled) return;
      if (!connected && wasConnectedRef.current) {
        setStatus("reconnecting");
        setError(null);
      }
    });

    const offReconnect = client.onReconnect(() => {
      if (cancelled) return;
      if (marketsReadyRef.current) {
        restoreStream();
        return;
      }
      void bootstrap().catch((err) => {
        if (cancelled) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : "Failed to connect to Deriv");
        setLoadingHistory(false);
      });
    });

    const onVisibility = () => {
      if (document.visibilityState !== "visible" || cancelled) return;
      void client.ping().catch(() => {
        if (marketsReadyRef.current) {
          restoreStream();
        } else {
          void bootstrapRef.current();
        }
      });
    };

    document.addEventListener("visibilitychange", onVisibility);

    void bootstrap().catch((err) => {
      if (cancelled) return;
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to connect to Deriv");
      setLoadingHistory(false);
    });

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      offConnection();
      offReconnect();
      unsubscribeTicksRef.current?.();
      client.disconnect();
      clientRef.current = null;
      wasConnectedRef.current = false;
    };
  }, [initialTimeframe, restoreStream]);

  const selectMarket = useCallback(
    (nextSymbol: string) => {
      const market = markets.find((item) => item.symbol === nextSymbol);
      if (!market || market.symbol === symbol) return;
      loadSymbol(market.symbol, market.displayName, timeframe);
    },
    [loadSymbol, markets, symbol, timeframe],
  );

  const setTimeframe = useCallback(
    (next: ChartTimeframe) => {
      if (next === timeframe) return;
      loadSymbol(symbol, displayName, next);
    },
    [displayName, loadSymbol, symbol, timeframe],
  );

  const subscribeContractQuote = useCallback(
    (
      direction: Position["direction"],
      stake: number,
      barriers: TradeBarriers,
      durationTicks: number,
      onQuote: (quote: ContractQuote) => void,
      onError: (message: string) => void,
    ) => {
      const client = clientRef.current;
      if (!client) {
        return Promise.reject(new Error("Market connection not ready"));
      }

      const spec = directionToContract(direction, barriers);
      return client.subscribeContractProposal(
        symbolRef.current,
        stake,
        spec,
        durationTicks,
        onQuote,
        onError,
      );
    },
    [],
  );

  const scanMarketTickPrices = useCallback(async (targetSymbol: string): Promise<number[]> => {
    const client = clientRef.current;
    if (!client) {
      throw new Error("Market connection not ready");
    }

    const { prices } = await client.getTickHistory(targetSymbol, TICK_ANALYSIS_COUNT, true);
    return prices;
  }, []);

  return {
    markets,
    symbol,
    displayName,
    timeframe,
    status,
    error,
    loadingHistory,
    price,
    priceChange,
    priceChangePct,
    chartData,
    digitStats,
    lastDigit,
    recentTicks,
    selectMarket,
    setTimeframe,
    subscribeContractQuote,
    scanMarketTickPrices,
  };
};
