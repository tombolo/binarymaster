import {
  type TradeBarriers,
  uniformWinProbability,
  type DigitContractSpec,
} from "@/lib/deriv/contracts";
import type { Position } from "@/lib/dashboard/portfolio";

const HOUSE_EDGE = 0.05;
const DEFAULT_DURATION_TICKS = 1;

export type ContractQuote = {
  askPrice: number;
  payoutTotal: number;
  profitAmount: number;
  profitPercent: number;
  source: "deriv" | "estimate";
};

export function parseProposalQuote(askPrice: number, payoutTotal: number): ContractQuote {
  const profitAmount = Math.max(0, payoutTotal - askPrice);
  const profitPercent = askPrice > 0 ? (profitAmount / askPrice) * 100 : 0;

  return {
    askPrice,
    payoutTotal,
    profitAmount,
    profitPercent,
    source: "deriv",
  };
}

/** Fallback when the proposal API is unavailable (mirrors inverse-risk payout shape). */
export function estimateContractQuote(
  direction: Position["direction"],
  stake: number,
  barriers: TradeBarriers,
): ContractQuote {
  const winChance = uniformWinProbability(direction, barriers);
  const profitRate = Math.max(0.01, (1 / winChance - 1) * (1 - HOUSE_EDGE));
  const profitAmount = stake * profitRate;
  const payoutTotal = stake + profitAmount;

  return {
    askPrice: stake,
    payoutTotal,
    profitAmount,
    profitPercent: profitRate * 100,
    source: "estimate",
  };
}

export function buildProposalRequest(
  symbol: string,
  stake: number,
  spec: DigitContractSpec,
  durationTicks = DEFAULT_DURATION_TICKS,
) {
  return {
    proposal: 1,
    amount: stake,
    basis: "stake",
    contract_type: spec.contractType,
    currency: "USD",
    duration: durationTicks,
    duration_unit: "t",
    symbol,
    ...(spec.barrier !== undefined ? { barrier: spec.barrier } : {}),
  };
}
