import type { DigitStat } from "@/lib/deriv/digits";
import type { Position } from "@/lib/trade/portfolio";

export type AiSignalTradeType = "even-odd" | "match" | "over-under";

export type MarketScanSnapshot = {
  symbol: string;
  displayName: string;
  digitStats: DigitStat[];
  lastDigit: number;
  sampleSize: number;
};

export type TradeSignal = {
  id: string;
  symbol: string;
  displayName: string;
  direction: Position["direction"];
  tradeType: AiSignalTradeType;
  label: string;
  confidence: number;
  reason: string;
  matchDigit?: number;
  overUnderBarrier?: number;
};

function clampConfidence(value: number): number {
  return Math.min(92, Math.max(52, Math.round(value)));
}

function evenOddSignal(market: MarketScanSnapshot): TradeSignal {
  const evenPct = market.digitStats
    .filter((digit) => digit.n % 2 === 0)
    .reduce((sum, digit) => sum + digit.pct, 0);
  const oddPct = 100 - evenPct;
  const evenLean = evenPct >= oddPct;
  const bias = Math.max(evenPct, oddPct);
  const confidence = clampConfidence(50 + (bias - 50) * 1.4);

  return {
    id: `${market.symbol}-even-odd`,
    symbol: market.symbol,
    displayName: market.displayName,
    direction: evenLean ? "even" : "odd",
    tradeType: "even-odd",
    label: evenLean ? "Even" : "Odd",
    confidence,
    reason: `${evenPct.toFixed(1)}% even vs ${oddPct.toFixed(1)}% odd over ${market.sampleSize} ticks`,
  };
}

function matchSignal(market: MarketScanSnapshot): TradeSignal | null {
  const hot = market.digitStats.reduce((best, digit) => (digit.pct > best.pct ? digit : best));
  if (hot.pct < 10.5) return null;

  return {
    id: `${market.symbol}-match-${hot.n}`,
    symbol: market.symbol,
    displayName: market.displayName,
    direction: "match",
    tradeType: "match",
    label: `Match ${hot.n}`,
    confidence: clampConfidence(48 + hot.pct * 3.2),
    reason: `Digit ${hot.n} leads at ${hot.pct.toFixed(1)}% frequency`,
    matchDigit: hot.n,
  };
}

function overUnderSignal(market: MarketScanSnapshot): TradeSignal | null {
  const hot = market.digitStats.reduce((best, digit) => (digit.pct > best.pct ? digit : best));
  const barrier = Math.min(8, Math.max(1, hot.n - 1));
  const overPct = market.digitStats
    .filter((digit) => digit.n > barrier)
    .reduce((sum, digit) => sum + digit.pct, 0);
  const underPct = 100 - overPct;
  const overLean = overPct >= underPct;
  const bias = Math.max(overPct, underPct);

  if (bias < 52) return null;

  return {
    id: `${market.symbol}-ou-${barrier}`,
    symbol: market.symbol,
    displayName: market.displayName,
    direction: overLean ? "over" : "under",
    tradeType: "over-under",
    label: overLean ? `Over ${barrier}` : `Under ${barrier}`,
    confidence: clampConfidence(50 + (bias - 50) * 1.2),
    reason: `${overPct.toFixed(1)}% over vs ${underPct.toFixed(1)}% under (barrier ${barrier})`,
    overUnderBarrier: barrier,
  };
}

export function buildSignalsForMarket(market: MarketScanSnapshot): TradeSignal[] {
  const signals: TradeSignal[] = [evenOddSignal(market)];

  const match = matchSignal(market);
  if (match) signals.push(match);

  const overUnder = overUnderSignal(market);
  if (overUnder) signals.push(overUnder);

  return signals;
}

export function rankTradeSignals(
  snapshots: MarketScanSnapshot[],
  options?: { tradeType?: AiSignalTradeType; limit?: number },
): TradeSignal[] {
  const limit = options?.limit ?? 8;
  let all = snapshots.flatMap(buildSignalsForMarket);
  if (options?.tradeType) {
    all = all.filter((signal) => signal.tradeType === options.tradeType);
  }

  const byKey = new Map<string, TradeSignal>();

  for (const signal of all) {
    const key = `${signal.symbol}:${signal.tradeType}:${signal.direction}:${signal.label}`;
    const existing = byKey.get(key);
    if (!existing || signal.confidence > existing.confidence) {
      byKey.set(key, signal);
    }
  }

  return [...byKey.values()].sort((a, b) => b.confidence - a.confidence).slice(0, limit);
}

/** Best single entry for a category — used by the Entry Scanner. */
export function pickBestSignal(
  snapshots: MarketScanSnapshot[],
  tradeType: AiSignalTradeType,
): TradeSignal | null {
  return rankTradeSignals(snapshots, { tradeType, limit: 1 })[0] ?? null;
}
