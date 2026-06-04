import type { Position } from "@/lib/dashboard/portfolio";

export type TradeBarriers = {
  /** Digit 0–9 for Match / Differ (DIGITMATCH / DIGITDIFF). */
  matchDigit: number;
  /** Barrier 0–9 for Over / Under (DIGITOVER / DIGITUNDER). */
  overUnderBarrier: number;
};

export const DEFAULT_TRADE_BARRIERS: TradeBarriers = {
  matchDigit: 5,
  overUnderBarrier: 4,
};

export function clampDigit(value: number): number {
  return Math.min(9, Math.max(0, Math.round(value)));
}

export type DigitContractSpec = {
  contractType: string;
  barrier?: string;
};

export function directionToContract(
  direction: Position["direction"],
  barriers: TradeBarriers,
): DigitContractSpec {
  const matchDigit = clampDigit(barriers.matchDigit);
  const overUnder = clampDigit(barriers.overUnderBarrier);

  switch (direction) {
    case "even":
      return { contractType: "DIGITEVEN" };
    case "odd":
      return { contractType: "DIGITODD" };
    case "match":
      return { contractType: "DIGITMATCH", barrier: String(matchDigit) };
    case "differ":
      return { contractType: "DIGITDIFF", barrier: String(matchDigit) };
    case "over":
      return { contractType: "DIGITOVER", barrier: String(overUnder) };
    case "under":
      return { contractType: "DIGITUNDER", barrier: String(overUnder) };
  }
}

/** Theoretical win chance for a uniform random last digit (0–9). */
export function uniformWinProbability(
  direction: Position["direction"],
  barriers: TradeBarriers,
): number {
  const overUnder = clampDigit(barriers.overUnderBarrier);

  switch (direction) {
    case "even":
    case "odd":
      return 0.5;
    case "match":
      return 0.1;
    case "differ":
      return 0.9;
    case "over": {
      const digitsAbove = 9 - overUnder;
      return digitsAbove / 10;
    }
    case "under": {
      return overUnder / 10;
    }
  }
}

export function contractDigitForDirection(
  direction: Position["direction"],
  barriers: TradeBarriers,
): number | null {
  if (direction === "match" || direction === "differ") {
    return clampDigit(barriers.matchDigit);
  }
  if (direction === "over" || direction === "under") {
    return clampDigit(barriers.overUnderBarrier);
  }
  return null;
}

export function isWinningDigit(
  direction: Position["direction"],
  lastDigit: number,
  contractDigit: number | null,
): boolean {
  switch (direction) {
    case "even":
      return lastDigit % 2 === 0;
    case "odd":
      return lastDigit % 2 !== 0;
    case "match":
      return contractDigit !== null && lastDigit === contractDigit;
    case "differ":
      return contractDigit !== null && lastDigit !== contractDigit;
    case "over":
      return contractDigit !== null && lastDigit > contractDigit;
    case "under":
      return contractDigit !== null && lastDigit < contractDigit;
  }
}
