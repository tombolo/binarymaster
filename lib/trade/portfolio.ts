import type { AccountType } from "@/lib/account/types";

export type Position = {
  id: string;
  symbol: string;
  displayName: string;
  direction: "even" | "odd" | "match" | "differ" | "over" | "under";
  stake: number;
  entryPrice: number;
  targetProfit: number;
  stopLoss: number;
  /** Total USD returned on a winning contract (stake + profit). */
  winPayout: number;
  /** Profit as % of stake from Deriv proposal at entry. */
  profitPercent: number;
  /** Deriv proposal id at entry (for buy API integration). */
  proposalId: string | null;
  /** Match/differ digit or over/under barrier chosen at entry; null for even/odd. */
  contractDigit: number | null;
  openedAt: number;
  expiresAt: number;
};

export type ClosedPosition = Position & {
  exitPrice: number;
  profit: number;
  closedAt: number;
  /** Demo vs real — used for win-streak limits per account. */
  accountType?: AccountType;
};

export type TransactionStatus = "pending" | "completed" | "rejected";

export type Transaction = {
  id: string;
  type: "deposit" | "withdraw";
  amount: number;
  createdAt: number;
  status?: TransactionStatus;
  processedAt?: number | null;
};

export type SessionStats = {
  tradeCount: number;
  wins: number;
  losses: number;
  profit: number;
};

export function emptySessionStats(): SessionStats {
  return { tradeCount: 0, wins: 0, losses: 0, profit: 0 };
}

export function sessionStatsFromClosed(closed: ClosedPosition[]): SessionStats {
  const wins = closed.filter((p) => p.profit > 0).length;
  const losses = closed.filter((p) => p.profit <= 0).length;
  const profit = closed.reduce((sum, p) => sum + p.profit, 0);
  return { tradeCount: closed.length, wins, losses, profit };
}
