"use client";

import { useCallback, useState } from "react";
import type { ClosedPosition, Position, SessionStats, Transaction } from "@/lib/dashboard/portfolio";
import { emptySessionStats, sessionStatsFromClosed } from "@/lib/dashboard/portfolio";
import { getLastDigit } from "@/lib/deriv/digits";

const PAYOUT_RATE = 0.9522;
const CONTRACT_DURATION_MS = 3000;

export type PlaceTradeInput = {
  direction: Position["direction"];
  stake: number;
  symbol: string;
  displayName: string;
  entryPrice: number;
  targetProfit: number;
  stopLoss: number;
};

export function useTradingPortfolio() {
  const [openPositions, setOpenPositions] = useState<Position[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPosition[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState(1000);
  const [placing, setPlacing] = useState(false);

  const sessionStats: SessionStats =
    closedPositions.length > 0 ? sessionStatsFromClosed(closedPositions) : emptySessionStats();

  const addTransaction = useCallback((type: Transaction["type"], amount: number) => {
    setTransactions((prev) => [
      { id: crypto.randomUUID(), type, amount, createdAt: Date.now() },
      ...prev,
    ]);
    setBalance((prev) => (type === "deposit" ? prev + amount : Math.max(0, prev - amount)));
  }, []);

  const placeTrade = useCallback(
    (input: PlaceTradeInput): { ok: true } | { ok: false; error: string } => {
      if (input.stake <= 0) return { ok: false, error: "Stake must be greater than zero" };
      if (input.stake > balance) return { ok: false, error: "Insufficient balance" };

      setPlacing(true);
      setBalance((prev) => prev - input.stake);

      const position: Position = {
        id: crypto.randomUUID(),
        symbol: input.symbol,
        displayName: input.displayName,
        direction: input.direction,
        stake: input.stake,
        entryPrice: input.entryPrice,
        targetProfit: input.targetProfit,
        stopLoss: input.stopLoss,
        payout: input.stake * PAYOUT_RATE,
        openedAt: Date.now(),
        expiresAt: Date.now() + CONTRACT_DURATION_MS,
      };

      setOpenPositions((prev) => [position, ...prev]);
      setPlacing(false);
      return { ok: true };
    },
    [balance],
  );

  const resolvePosition = useCallback((position: Position, exitPrice: number): ClosedPosition => {
    const lastDigit = getLastDigit(exitPrice);
    const entryDigit = getLastDigit(position.entryPrice);
    const isEven = lastDigit % 2 === 0;

    let won = false;
    switch (position.direction) {
      case "even":
        won = isEven;
        break;
      case "odd":
        won = !isEven;
        break;
      case "match":
        won = lastDigit === entryDigit;
        break;
      case "differ":
        won = lastDigit !== entryDigit;
        break;
      case "over":
        won = lastDigit > 4;
        break;
      case "under":
        won = lastDigit <= 4;
        break;
    }

    const profit = won ? position.stake * PAYOUT_RATE : -position.stake;

    return {
      ...position,
      exitPrice,
      profit,
      closedAt: Date.now(),
    };
  }, []);

  const settleExpired = useCallback(
    (currentPrice: number) => {
      const now = Date.now();
      setOpenPositions((prev) => {
        const toClose = prev.filter((p) => p.expiresAt <= now);
        if (toClose.length === 0) return prev;

        const closed = toClose.map((p) => resolvePosition(p, currentPrice));
        setClosedPositions((c) => [...closed, ...c]);

        for (const p of closed) {
          if (p.profit > 0) {
            setBalance((b) => b + p.stake + p.profit);
          }
        }

        return prev.filter((p) => p.expiresAt > now);
      });
    },
    [resolvePosition],
  );

  return {
    openPositions,
    closedPositions,
    transactions,
    balance,
    sessionStats,
    placing,
    payoutRate: PAYOUT_RATE,
    addTransaction,
    placeTrade,
    settleExpired,
  };
}
