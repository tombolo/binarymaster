import type { Position } from "@/lib/dashboard/portfolio";

/** Last-digit barrier used for Over / Under (matches Deriv DIGITOVER / DIGITUNDER). */
export const OVER_UNDER_BARRIER = 4;

export type DigitContractSpec = {
  contractType: string;
  barrier?: string;
};

export function directionToContract(
  direction: Position["direction"],
  matchBarrier: number,
): DigitContractSpec {
  switch (direction) {
    case "even":
      return { contractType: "DIGITEVEN" };
    case "odd":
      return { contractType: "DIGITODD" };
    case "match":
      return { contractType: "DIGITMATCH", barrier: String(matchBarrier) };
    case "differ":
      return { contractType: "DIGITDIFF", barrier: String(matchBarrier) };
    case "over":
      return { contractType: "DIGITOVER", barrier: String(OVER_UNDER_BARRIER) };
    case "under":
      return { contractType: "DIGITUNDER", barrier: String(OVER_UNDER_BARRIER) };
  }
}

/** Theoretical win chance for a uniform random last digit (0–9). */
export function uniformWinProbability(
  direction: Position["direction"],
  matchBarrier: number,
): number {
  switch (direction) {
    case "even":
    case "odd":
      return 0.5;
    case "match":
      return 0.1;
    case "differ":
      return 0.9;
    case "over": {
      const digitsAbove = 9 - OVER_UNDER_BARRIER;
      return digitsAbove / 10;
    }
    case "under": {
      return OVER_UNDER_BARRIER / 10;
    }
  }
}
