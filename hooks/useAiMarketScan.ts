"use client";

import { useCallback, useRef, useState } from "react";

import { analyzeDigitStats, getLastDigit } from "@/lib/deriv/digits";
import { TICK_ANALYSIS_COUNT } from "@/lib/deriv/config";
import type { DerivMarket } from "@/lib/deriv/types";
import {
  pickBestSignal,
  rankTradeSignals,
  type AiSignalTradeType,
  type MarketScanSnapshot,
  type TradeSignal,
} from "@/lib/trade/ai-signals";

type UseAiMarketScanOptions = {
  markets: DerivMarket[];
  scanMarket: (symbol: string) => Promise<number[]>;
};

export function useAiMarketScan({ markets, scanMarket }: UseAiMarketScanOptions) {
  const [signals, setSignals] = useState<TradeSignal[]>([]);
  const [bestSignal, setBestSignal] = useState<TradeSignal | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<number | null>(null);
  const [lastTradeType, setLastTradeType] = useState<AiSignalTradeType | null>(null);
  const scanIdRef = useRef(0);

  const reset = useCallback(() => {
    scanIdRef.current += 1;
    setScanning(false);
    setSignals([]);
    setBestSignal(null);
    setProgress({ done: 0, total: 0 });
    setError(null);
    setScannedAt(null);
    setLastTradeType(null);
  }, []);

  const runScan = useCallback(
    async (tradeType: AiSignalTradeType) => {
      if (markets.length === 0) {
        setError("Markets are still loading");
        return;
      }

      const scanId = scanIdRef.current + 1;
      scanIdRef.current = scanId;
      setScanning(true);
      setError(null);
      setBestSignal(null);
      setSignals([]);
      setLastTradeType(tradeType);
      setProgress({ done: 0, total: markets.length });

      const snapshots: MarketScanSnapshot[] = [];

      try {
        for (let index = 0; index < markets.length; index += 1) {
          if (scanIdRef.current !== scanId) return;

          const market = markets[index];
          try {
            const prices = await scanMarket(market.symbol);
            if (prices.length === 0) continue;

            snapshots.push({
              symbol: market.symbol,
              displayName: market.displayName,
              digitStats: analyzeDigitStats(prices),
              lastDigit: getLastDigit(prices[prices.length - 1] ?? 0),
              sampleSize: Math.min(prices.length, TICK_ANALYSIS_COUNT),
            });
          } catch {
            /* skip failed market */
          }

          setProgress({ done: index + 1, total: markets.length });
        }

        if (scanIdRef.current !== scanId) return;

        if (snapshots.length === 0) {
          setError("Could not read market data. Check your connection and try again.");
          setSignals([]);
          setBestSignal(null);
          return;
        }

        const ranked = rankTradeSignals(snapshots, { tradeType, limit: 6 });
        const best = pickBestSignal(snapshots, tradeType);
        setSignals(ranked);
        setBestSignal(best);
        setScannedAt(Date.now());

        if (!best) {
          setError("No strong entry found for this category. Try another market type.");
        }
      } catch {
        if (scanIdRef.current !== scanId) return;
        setError("Market scan failed. Please try again.");
      } finally {
        if (scanIdRef.current === scanId) {
          setScanning(false);
        }
      }
    },
    [markets, scanMarket],
  );

  return {
    signals,
    bestSignal,
    scanning,
    progress,
    error,
    scannedAt,
    lastTradeType,
    runScan,
    reset,
  };
}
