import type { DigitContractSpec } from "@/lib/deriv/contracts";
import type { DerivProposal } from "@/lib/deriv/types";

export const DEFAULT_DURATION_TICKS = 1;

/** Quote parsed from Deriv `proposal` response — never computed locally. */
export type ContractQuote = {
  proposalId: string | null;
  askPrice: number;
  payoutTotal: number;
  profitAmount: number;
  profitPercent: number;
  displayValue: string | null;
  spot: number | null;
};

export function parseProposalResponse(
  proposal: DerivProposal,
  fallbackAsk = 0,
): ContractQuote {
  const askPrice =
    proposal.ask_price !== undefined && proposal.ask_price !== null
      ? Number(proposal.ask_price)
      : fallbackAsk;

  if (proposal.payout === undefined || proposal.payout === null) {
    throw new Error("Deriv proposal did not return a payout");
  }

  const payoutTotal = Number(proposal.payout);
  if (!Number.isFinite(askPrice) || !Number.isFinite(payoutTotal)) {
    throw new Error("Invalid proposal prices from Deriv");
  }

  const profitAmount = payoutTotal - askPrice;
  const profitPercent = askPrice > 0 ? (profitAmount / askPrice) * 100 : 0;

  return {
    proposalId: proposal.id ?? null,
    askPrice,
    payoutTotal,
    profitAmount,
    profitPercent,
    displayValue:
      proposal.display_value !== undefined && proposal.display_value !== null
        ? String(proposal.display_value)
        : null,
    spot:
      proposal.spot !== undefined && proposal.spot !== null ? Number(proposal.spot) : null,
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
    basis: "stake" as const,
    contract_type: spec.contractType,
    currency: "USD",
    duration: durationTicks,
    duration_unit: "t" as const,
    // Options public WebSocket schema uses underlying_symbol (not symbol).
    underlying_symbol: symbol,
    ...(spec.barrier !== undefined ? { barrier: spec.barrier } : {}),
  };
}
