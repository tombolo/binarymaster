"use client";

import { useCallback, useState } from "react";
import type {
  ClosedPosition,
  Position,
  SessionStats,
  Transaction,
} from "@/lib/dashboard/portfolio";
import { emptySessionStats, sessionStatsFromClosed } from "@/lib/dashboard/portfolio";

export function useTradingPortfolio() {
  const [openPositions, setOpenPositions] = useState<Position[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPosition[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState(0);

  const sessionStats: SessionStats =
    closedPositions.length > 0 ? sessionStatsFromClosed(closedPositions) : emptySessionStats();

  const addTransaction = useCallback((type: Transaction["type"], amount: number) => {
    setTransactions((prev) => [
      {
        id: crypto.randomUUID(),
        type,
        amount,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setBalance((prev) => (type === "deposit" ? prev + amount : Math.max(0, prev - amount)));
  }, []);

  return {
    openPositions,
    closedPositions,
    transactions,
    balance,
    sessionStats,
    addTransaction,
    setOpenPositions,
    setClosedPositions,
  };
}
