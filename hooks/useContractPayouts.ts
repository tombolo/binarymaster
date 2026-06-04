"use client";

import { useEffect, useRef, useState } from "react";
import type { TradeBarriers } from "@/lib/deriv/contracts";
import type { ContractQuote } from "@/lib/deriv/proposal";
import type { Position } from "@/lib/dashboard/portfolio";

export type ContractQuoteState = {
  loading: boolean;
  error: string | null;
  proposalId: string | null;
  askPrice: number;
  payoutTotal: number;
  profitAmount: number;
  profitPercent: number;
};

const QUOTE_DEBOUNCE_MS = 300;

function emptyQuote(stake: number): ContractQuoteState {
  return {
    loading: true,
    error: null,
    proposalId: null,
    askPrice: stake,
    payoutTotal: stake,
    profitAmount: 0,
    profitPercent: 0,
  };
}

function fromDerivQuote(quote: ContractQuote): ContractQuoteState {
  return {
    loading: false,
    error: null,
    proposalId: quote.proposalId,
    askPrice: quote.askPrice,
    payoutTotal: quote.payoutTotal,
    profitAmount: quote.profitAmount,
    profitPercent: quote.profitPercent,
  };
}

function failedQuote(stake: number, error: string): ContractQuoteState {
  return {
    loading: false,
    error,
    proposalId: null,
    askPrice: stake,
    payoutTotal: stake,
    profitAmount: 0,
    profitPercent: 0,
  };
}

export function useContractPayouts(params: {
  symbol: string;
  stake: number;
  durationTicks: number;
  tradeType: "even-odd" | "match" | "over-under";
  barriers: TradeBarriers;
  primaryDirection: Position["direction"];
  secondaryDirection: Position["direction"];
  subscribeContractQuote: (
    direction: Position["direction"],
    stake: number,
    barriers: TradeBarriers,
    durationTicks: number,
    onQuote: (quote: ContractQuote) => void,
    onError: (message: string) => void,
  ) => Promise<() => void>;
  enabled: boolean;
}) {
  const [primary, setPrimary] = useState<ContractQuoteState>(() => emptyQuote(params.stake));
  const [secondary, setSecondary] = useState<ContractQuoteState>(() => emptyQuote(params.stake));
  const generationRef = useRef(0);

  useEffect(() => {
    if (!params.enabled || params.stake <= 0) {
      setPrimary(emptyQuote(params.stake));
      setSecondary(emptyQuote(params.stake));
      return;
    }

    const generation = ++generationRef.current;
    setPrimary(emptyQuote(params.stake));
    setSecondary(emptyQuote(params.stake));

    let cleanupPrimary: (() => void) | undefined;
    let cleanupSecondary: (() => void) | undefined;

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const [unsubPrimary, unsubSecondary] = await Promise.all([
            params.subscribeContractQuote(
              params.primaryDirection,
              params.stake,
              params.barriers,
              params.durationTicks,
              (quote) => {
                if (generation !== generationRef.current) return;
                setPrimary(fromDerivQuote(quote));
              },
              (message) => {
                if (generation !== generationRef.current) return;
                setPrimary(failedQuote(params.stake, message));
              },
            ),
            params.subscribeContractQuote(
              params.secondaryDirection,
              params.stake,
              params.barriers,
              params.durationTicks,
              (quote) => {
                if (generation !== generationRef.current) return;
                setSecondary(fromDerivQuote(quote));
              },
              (message) => {
                if (generation !== generationRef.current) return;
                setSecondary(failedQuote(params.stake, message));
              },
            ),
          ]);

          if (generation !== generationRef.current) {
            await unsubPrimary();
            await unsubSecondary();
            return;
          }

          cleanupPrimary = unsubPrimary;
          cleanupSecondary = unsubSecondary;
        } catch (err) {
          if (generation !== generationRef.current) return;
          const message = err instanceof Error ? err.message : "Proposal unavailable";
          setPrimary(failedQuote(params.stake, message));
          setSecondary(failedQuote(params.stake, message));
        }
      })();
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      generationRef.current += 1;
      void cleanupPrimary?.();
      void cleanupSecondary?.();
    };
  }, [
    params.enabled,
    params.symbol,
    params.stake,
    params.durationTicks,
    params.tradeType,
    params.barriers.matchDigit,
    params.barriers.overUnderBarrier,
    params.primaryDirection,
    params.secondaryDirection,
    params.subscribeContractQuote,
  ]);

  return { primary, secondary };
}
