import type { CandlePoint } from "./types";

export function parseDerivCandles(
  candles: Array<{ epoch?: number; open?: number; high?: number; low?: number; close?: number }>,
): CandlePoint[] {
  return candles
    .filter(
      (candle) =>
        candle.epoch != null &&
        candle.open != null &&
        candle.high != null &&
        candle.low != null &&
        candle.close != null,
    )
    .map((candle) => ({
      time: candle.epoch as number,
      open: candle.open as number,
      high: candle.high as number,
      low: candle.low as number,
      close: candle.close as number,
    }));
}

export function updateCandleWithTick(
  candles: CandlePoint[],
  quote: number,
  epoch: number,
  granularity: number,
): CandlePoint[] {
  const periodStart = Math.floor(epoch / granularity) * granularity;
  const next = [...candles];
  const last = next[next.length - 1];

  if (!last || last.time < periodStart) {
    next.push({ time: periodStart, open: quote, high: quote, low: quote, close: quote });
  } else {
    next[next.length - 1] = {
      ...last,
      close: quote,
      high: Math.max(last.high, quote),
      low: Math.min(last.low, quote),
    };
  }

  return next.slice(-500);
}
