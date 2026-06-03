"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DigitStat } from "@/lib/deriv/digits";
import { DEFAULT_SYMBOL, TICK_ANALYSIS_COUNT } from "@/lib/deriv/config";
import { analyzeDigitStats, emptyDigitStats, getLastDigit } from "@/lib/deriv/digits";
import { parseVolatilityMarkets } from "@/lib/deriv/symbols";
import type { ChartPoint, DerivMarket } from "@/lib/deriv/types";
import { DerivWsClient } from "@/lib/deriv/ws-client";

function toChartPoints(prices: number[], times: number[]): ChartPoint[] {
  const length = Math.min(prices.length, times.length);
  const points: ChartPoint[] = [];

  for (let i = 0; i < length; i++) {
    points.push({
      time: times[i],
      value: prices[i],
    });
  }

  return points;
}

function trimTickWindow(prices: number[], times: number[]) {
  if (prices.length <= TICK_ANALYSIS_COUNT) {
    return { prices, times };
  }

  return {
    prices: prices.slice(-TICK_ANALYSIS_COUNT),
    times: times.slice(-TICK_ANALYSIS_COUNT),
  };
}

export function useDerivMarket() {
  const clientRef = useRef<DerivWsClient | null>(null);
  const pricesRef = useRef<number[]>([]);
  const timesRef = useRef<number[]>([]);
  const unsubscribeTicksRef = useRef<(() => void) | null>(null);

  const [markets, setMarkets] = useState<DerivMarket[]>([]);
  const [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [displayName, setDisplayName] = useState("Volatility 10 (1s) Index");
  const [status, setStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [error, setError] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [price, setPrice] = useState(0);
  const [priceChange, setPriceChange] = useState(0);
  const [priceChangePct, setPriceChangePct] = useState(0);
  const [chartPoints, setChartPoints] = useState<ChartPoint[]>([]);
  const [digitStats, setDigitStats] = useState<DigitStat[]>(emptyDigitStats());
  const [lastDigit, setLastDigit] = useState(0);

  const applyTickWindow = useCallback((prices: number[], times: number[]) => {
    const trimmed = trimTickWindow(prices, times);
    pricesRef.current = trimmed.prices;
    timesRef.current = trimmed.times;

    const points = toChartPoints(trimmed.prices, trimmed.times);
    setChartPoints(points);
    setDigitStats(analyzeDigitStats(trimmed.prices));

    const latest = trimmed.prices[trimmed.prices.length - 1] ?? 0;
    const open = trimmed.prices[0] ?? latest;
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
    },
    [applyTickWindow],
  );

  const loadSymbol = useCallback(
    async (nextSymbol: string, nextDisplayName: string) => {
      const client = clientRef.current;
      if (!client) return;

      setLoadingHistory(true);
      setError(null);

      unsubscribeTicksRef.current?.();
      unsubscribeTicksRef.current = null;

      try {
        const { prices, times } = await client.getTickHistory(nextSymbol, TICK_ANALYSIS_COUNT);
        applyTickWindow(prices, times);

        const unsubscribe = await client.subscribeTicks(nextSymbol, (tick) => {
          appendTick(tick.quote, tick.epoch);
        });
        unsubscribeTicksRef.current = () => {
          void unsubscribe();
        };

        setSymbol(nextSymbol);
        setDisplayName(nextDisplayName);
        setStatus("connected");
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : "Failed to load market data");
      } finally {
        setLoadingHistory(false);
      }
    },
    [appendTick, applyTickWindow],
  );

  const loadSymbolRef = useRef(loadSymbol);
  loadSymbolRef.current = loadSymbol;

  useEffect(() => {
    const client = new DerivWsClient();
    clientRef.current = client;
    let cancelled = false;

    (async () => {
      try {
        setStatus("connecting");
        await client.connect();

        const activeSymbols = await client.getActiveSymbols();
        if (cancelled) return;

        const volatilityMarkets = parseVolatilityMarkets(activeSymbols);
        setMarkets(volatilityMarkets);

        const initial =
          volatilityMarkets.find((market) => market.symbol === DEFAULT_SYMBOL) ??
          volatilityMarkets[0];

        if (!initial) {
          throw new Error("No volatility markets available from Deriv");
        }

        await loadSymbolRef.current(initial.symbol, initial.displayName);
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : "Failed to connect to Deriv");
        setLoadingHistory(false);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribeTicksRef.current?.();
      client.disconnect();
      clientRef.current = null;
    };
  }, []);

  const selectMarket = useCallback(
    (nextSymbol: string) => {
      const market = markets.find((item) => item.symbol === nextSymbol);
      if (!market || market.symbol === symbol) return;
      loadSymbol(market.symbol, market.displayName);
    },
    [loadSymbol, markets, symbol],
  );

  return {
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
  };
}
