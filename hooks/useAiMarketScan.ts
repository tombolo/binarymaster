"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { analyzeDigitStats, getLastDigit } from "@/lib/deriv/digits";
import { TICK_ANALYSIS_COUNT } from "@/lib/deriv/config";
import type { DerivMarket } from "@/lib/deriv/types";
import {
  rankTradeSignals,
  type MarketScanSnapshot,
  type TradeSignal,
} from "@/lib/trade/ai-signals";

type UseAiMarketScanOptions = {
  markets: DerivMarket[];
  scanMarket: (symbol: string) => Promise<number[]>;
  enabled: boolean;
};

export function useAiMarketScan({ markets, scanMarket, enabled }: UseAiMarketScanOptions) {
  const [signals, setSignals] = useState<TradeSignal[]>([]);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<number | null>(null);
  const scanIdRef = useRef(0);

  const runScan = useCallback(async () => {
    if (markets.length === 0) {
      setError("Markets are still loading");
      return;
    }

    const scanId = scanIdRef.current + 1;
    scanIdRef.current = scanId;
    setScanning(true);
    setError(null);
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
        return;
      }

      setSignals(rankTradeSignals(snapshots));
      setScannedAt(Date.now());
    } catch {
      if (scanIdRef.current !== scanId) return;
      setError("Market scan failed. Please try again.");
    } finally {
      if (scanIdRef.current === scanId) {
        setScanning(false);
      }
    }
  }, [markets, scanMarket]);

  useEffect(() => {
    if (!enabled) return;
    void runScan();
  }, [enabled, runScan]);

  return {
    signals,
    scanning,
    progress,
    error,
    scannedAt,
    rescan: runScan,
  };
}
