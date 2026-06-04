"use client";

import { useEffect, useRef, useState } from "react";
import type { TradeBarriers } from "@/lib/deriv/contracts";
import {
  estimateContractQuote,
  type ContractQuote,
} from "@/lib/deriv/proposal";
import type { Position } from "@/lib/dashboard/portfolio";

export type ContractQuoteState = ContractQuote & {
  loading: boolean;
};

const QUOTE_DEBOUNCE_MS = 350;

function idleQuote(stake: number): ContractQuoteState {
  return {
    askPrice: stake,
    payoutTotal: stake,
    profitAmount: 0,
    profitPercent: 0,
    source: "estimate",
    loading: true,
  };
}

export function useContractPayouts(params: {
  symbol: string;
  stake: number;
  tradeType: "even-odd" | "match" | "over-under";
  barriers: TradeBarriers;
  primaryDirection: Position["direction"];
  secondaryDirection: Position["direction"];
  getContractQuote: (
    direction: Position["direction"],
    stake: number,
    barriers: TradeBarriers,
  ) => Promise<ContractQuote>;
  enabled: boolean;
}) {
  const [primary, setPrimary] = useState<ContractQuoteState>(() => idleQuote(params.stake));
  const [secondary, setSecondary] = useState<ContractQuoteState>(() => idleQuote(params.stake));
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!params.enabled || params.stake <= 0) {
      setPrimary(idleQuote(params.stake));
      setSecondary(idleQuote(params.stake));
      return;
    }

    const requestId = ++requestIdRef.current;
    setPrimary((prev) => ({ ...prev, loading: true }));
    setSecondary((prev) => ({ ...prev, loading: true }));

    const timer = window.setTimeout(() => {
      void (async () => {
        const fetchOne = async (direction: Position["direction"]) => {
          try {
            return await params.getContractQuote(direction, params.stake, params.barriers);
          } catch {
            return estimateContractQuote(direction, params.stake, params.barriers);
          }
        };

        const [primaryQuote, secondaryQuote] = await Promise.all([
          fetchOne(params.primaryDirection),
          fetchOne(params.secondaryDirection),
        ]);

        if (requestId !== requestIdRef.current) return;

        setPrimary({ ...primaryQuote, loading: false });
        setSecondary({ ...secondaryQuote, loading: false });
      })();
    }, QUOTE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    params.enabled,
    params.symbol,
    params.stake,
    params.tradeType,
    params.barriers.matchDigit,
    params.barriers.overUnderBarrier,
    params.primaryDirection,
    params.secondaryDirection,
    params.getContractQuote,
  ]);

  return { primary, secondary };
}
