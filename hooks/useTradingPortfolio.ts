"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEMO_STARTING_BALANCE } from "@/lib/account/constants";
import { contractDigitForDirection, isWinningDigit, type TradeBarriers } from "@/lib/deriv/contracts";
import type { ContractQuote } from "@/lib/deriv/proposal";
import type { AccountType } from "@/lib/account/types";
import type { ClosedPosition, Position, SessionStats, Transaction } from "@/lib/dashboard/portfolio";
import { emptySessionStats, sessionStatsFromClosed } from "@/lib/dashboard/portfolio";
import { getLastDigit } from "@/lib/deriv/digits";
import { mpesaFailureMessage } from "@/lib/mpesa/user-messages";

/** Simulated contract length per tick (matches UI duration presets). */
export const TICK_DURATION_MS = 3000;
const BALANCE_SYNC_MS = 600;
const STORAGE_ACCOUNT = "passtrades-account-type";

async function persistClosedTrades(accountType: AccountType, trades: ClosedPosition[]) {
  try {
    await fetch("/api/trading/closed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ accountType, trades }),
    });
  } catch {
    /* best-effort sync */
  }
}

async function persistTransaction(transaction: Transaction) {
  try {
    await fetch("/api/trading/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ transaction }),
    });
  } catch {
    /* best-effort sync */
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type PlaceTradeInput = {
  direction: Position["direction"];
  stake: number;
  symbol: string;
  displayName: string;
  entryPrice: number;
  targetProfit: number;
  stopLoss: number;
  quote: ContractQuote;
  barriers: TradeBarriers;
  durationTicks: number;
};

export function useTradingPortfolio() {
  const [accountType, setAccountType] = useState<AccountType>("demo");
  const [openPositions, setOpenPositions] = useState<Position[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPosition[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [demoBalance, setDemoBalance] = useState(DEMO_STARTING_BALANCE);
  const [realBalance, setRealBalance] = useState(0);
  const [balanceReady, setBalanceReady] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [placing, setPlacing] = useState(false);

  const skipDemoSyncRef = useRef(false);
  const skipRealSyncRef = useRef(false);
  const demoBalanceRef = useRef(demoBalance);
  const realBalanceRef = useRef(realBalance);
  const accountTypeRef = useRef(accountType);

  demoBalanceRef.current = demoBalance;
  realBalanceRef.current = realBalance;
  accountTypeRef.current = accountType;

  const balance = accountType === "demo" ? demoBalance : realBalance;

  const sessionStats: SessionStats =
    closedPositions.length > 0 ? sessionStatsFromClosed(closedPositions) : emptySessionStats();

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_ACCOUNT);
    if (stored === "demo" || stored === "real") {
      setAccountType(stored);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [demoRes, realRes, historyRes] = await Promise.all([
          fetch("/api/account/demo", { credentials: "include" }),
          fetch("/api/account/real", { credentials: "include" }),
          fetch("/api/trading/history", { credentials: "include" }),
        ]);
        const demoData = (await demoRes.json()) as { balance?: number };
        const realData = (await realRes.json()) as { balance?: number };
        const historyData = (await historyRes.json()) as {
          closedPositions?: ClosedPosition[];
          transactions?: Transaction[];
        };

        if (cancelled) return;

        if (demoRes.ok && typeof demoData.balance === "number") {
          skipDemoSyncRef.current = true;
          setDemoBalance(demoData.balance);
        }
        if (realRes.ok && typeof realData.balance === "number") {
          skipRealSyncRef.current = true;
          setRealBalance(realData.balance);
        }
        if (historyRes.ok) {
          if (Array.isArray(historyData.closedPositions)) {
            setClosedPositions(historyData.closedPositions);
          }
          if (Array.isArray(historyData.transactions)) {
            setTransactions(historyData.transactions);
          }
        }
        setBalanceReady(true);
      } catch {
        if (!cancelled) {
          setBalanceReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!balanceReady) return;

    if (skipDemoSyncRef.current) {
      skipDemoSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void fetch("/api/account/demo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ balance: demoBalanceRef.current }),
      });
    }, BALANCE_SYNC_MS);

    return () => window.clearTimeout(timer);
  }, [demoBalance, balanceReady]);

  useEffect(() => {
    if (!balanceReady) return;

    if (skipRealSyncRef.current) {
      skipRealSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void fetch("/api/account/real", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ balance: realBalanceRef.current }),
      });
    }, BALANCE_SYNC_MS);

    return () => window.clearTimeout(timer);
  }, [realBalance, balanceReady]);

  const adjustActiveBalance = useCallback((updater: (prev: number) => number) => {
    if (accountTypeRef.current === "demo") {
      setDemoBalance(updater);
    } else {
      setRealBalance(updater);
    }
  }, []);

  const switchAccount = useCallback((type: AccountType) => {
    setAccountType(type);
    accountTypeRef.current = type;
    localStorage.setItem(STORAGE_ACCOUNT, type);
    setOpenPositions([]);
  }, []);

  const refreshRealBalance = useCallback(async () => {
    try {
      const response = await fetch("/api/account/real", { credentials: "include" });
      const data = (await response.json()) as { balance?: number };
      if (typeof data.balance === "number") {
        skipRealSyncRef.current = true;
        setRealBalance(data.balance);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const refreshTransactions = useCallback(async () => {
    try {
      const response = await fetch("/api/trading/history", { credentials: "include" });
      const data = (await response.json()) as { transactions?: Transaction[] };
      if (Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const depositViaMpesa = useCallback(
    async (input: {
      phone: string;
      amountKes: number;
    }): Promise<
      | { ok: true; amountUsd: number; customerMessage: string }
      | { ok: false; error: string }
    > => {
      if (!balanceReady) return { ok: false, error: "Balance is still loading" };

      const log = (step: string, details?: Record<string, unknown>) => {
        console.log(`[mpesa-client] ${step}`, {
          at: new Date().toISOString(),
          ...(details ?? {}),
        });
      };

      try {
        log("stk-push:start", { amountKes: input.amountKes, phoneLength: input.phone.length });

        const response = await fetch("/api/payments/mpesa/stk-push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(input),
        });
        const rawJson = await response.text();
        let data: {
          checkoutRequestId?: string;
          customerMessage?: string;
          amountUsd?: number;
          error?: string;
          debug?: Record<string, unknown>;
        };
        try {
          data = JSON.parse(rawJson) as typeof data;
        } catch {
          log("stk-push:invalid-json", { status: response.status, rawPreview: rawJson.slice(0, 300) });
          return { ok: false, error: "Invalid response from payment server" };
        }

        log("stk-push:response-full", {
          status: response.status,
          ok: response.ok,
          body: data,
        });

        if (!response.ok || !data.checkoutRequestId) {
          log("stk-push:failed", {
            error: data.error,
            debug: data.debug ?? null,
          });

          try {
            const diagRes = await fetch("/api/payments/mpesa/diagnose", { credentials: "include" });
            const diagText = await diagRes.text();
            log("stk-push:diagnose", {
              status: diagRes.status,
              body: (() => {
                try {
                  return JSON.parse(diagText) as Record<string, unknown>;
                } catch {
                  return { rawPreview: diagText.slice(0, 400) };
                }
              })(),
            });
          } catch (diagErr) {
            console.error("[mpesa-client] diagnose:failed", diagErr);
          }

          const hint =
            typeof data.debug === "object" && data.debug && "hint" in data.debug
              ? String(data.debug.hint)
              : null;
          return {
            ok: false,
            error: hint ? `${data.error ?? "STK push failed"} — ${hint}` : (data.error ?? "STK push failed"),
          };
        }

        const checkoutRequestId = data.checkoutRequestId;
        const customerMessage = data.customerMessage ?? "Check your phone for the M-Pesa prompt.";

        log("poll:start", { checkoutRequestId, maxAttempts: 45 });

        for (let attempt = 0; attempt < 45; attempt += 1) {
          await sleep(2000);
          const statusRes = await fetch(
            `/api/payments/mpesa/status?checkoutRequestId=${encodeURIComponent(checkoutRequestId)}`,
            { credentials: "include" },
          );
          const statusData = (await statusRes.json()) as {
            status?: string;
            amountUsd?: number;
            resultCode?: number | null;
            resultDesc?: string | null;
            error?: string;
          };

          if (!statusRes.ok) {
            if (attempt % 5 === 0) {
              log("poll:http-error", {
                attempt: attempt + 1,
                status: statusRes.status,
                error: statusData.error ?? null,
              });
            }
            continue;
          }

          if (statusData.status !== "pending" || attempt % 5 === 0) {
            log("poll:tick", {
              attempt: attempt + 1,
              paymentStatus: statusData.status ?? null,
              resultDesc: statusData.resultDesc ?? null,
            });
          }

          if (statusData.status === "completed") {
            const amountUsd = statusData.amountUsd ?? data.amountUsd ?? 0;
            skipRealSyncRef.current = true;
            await refreshRealBalance();
            await refreshTransactions();
            log("poll:completed", { amountUsd });
            return { ok: true, amountUsd, customerMessage };
          }

          if (statusData.status === "failed") {
            const friendly = mpesaFailureMessage(
              statusData.resultDesc ?? null,
              statusData.resultCode ?? null,
            );
            log("poll:failed", {
              resultCode: statusData.resultCode,
              resultDesc: statusData.resultDesc,
              friendly,
            });
            return { ok: false, error: friendly };
          }
        }

        log("poll:timeout", { checkoutRequestId });
        return {
          ok: false,
          error:
            "Payment is still pending. If you completed M-Pesa, your balance will update shortly.",
        };
      } catch (err) {
        console.error("[mpesa-client] stk-push:exception", err);
        return { ok: false, error: "Unable to start M-Pesa payment" };
      }
    },
    [balanceReady, refreshRealBalance, refreshTransactions],
  );

  const depositReal = useCallback(
    async (amount: number): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!balanceReady) return { ok: false, error: "Balance is still loading" };
      if (amount <= 0) return { ok: false, error: "Amount must be greater than zero" };

      const nextBalance = realBalanceRef.current + amount;

      try {
        const response = await fetch("/api/account/real", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ balance: nextBalance }),
        });
        const data = (await response.json()) as { balance?: number; error?: string };

        if (!response.ok || typeof data.balance !== "number") {
          return { ok: false, error: data.error ?? "Unable to deposit" };
        }

        skipRealSyncRef.current = true;
        setRealBalance(data.balance);
        const tx: Transaction = {
          id: crypto.randomUUID(),
          type: "deposit",
          amount,
          createdAt: Date.now(),
        };
        setTransactions((prev) => [tx, ...prev]);
        void persistTransaction(tx);
        return { ok: true };
      } catch {
        return { ok: false, error: "Unable to deposit" };
      }
    },
    [balanceReady],
  );

  const withdrawReal = useCallback(
    async (amount: number): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!balanceReady) return { ok: false, error: "Balance is still loading" };
      if (amount <= 0) return { ok: false, error: "Amount must be greater than zero" };
      if (amount > realBalanceRef.current) {
        return { ok: false, error: "Insufficient real balance" };
      }

      const nextBalance = realBalanceRef.current - amount;

      try {
        const response = await fetch("/api/account/real", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ balance: nextBalance }),
        });
        const data = (await response.json()) as { balance?: number; error?: string };

        if (!response.ok || typeof data.balance !== "number") {
          return { ok: false, error: data.error ?? "Unable to withdraw" };
        }

        skipRealSyncRef.current = true;
        setRealBalance(data.balance);
        const tx: Transaction = {
          id: crypto.randomUUID(),
          type: "withdraw",
          amount,
          createdAt: Date.now(),
        };
        setTransactions((prev) => [tx, ...prev]);
        void persistTransaction(tx);
        return { ok: true };
      } catch {
        return { ok: false, error: "Unable to withdraw" };
      }
    },
    [balanceReady],
  );

  const placeTrade = useCallback(
    (input: PlaceTradeInput): { ok: true } | { ok: false; error: string } => {
      if (!balanceReady) return { ok: false, error: "Balance is still loading" };
      if (input.stake <= 0) return { ok: false, error: "Stake must be greater than zero" };

      const activeBalance = accountTypeRef.current === "demo" ? demoBalanceRef.current : realBalanceRef.current;
      if (input.stake > activeBalance) return { ok: false, error: "Insufficient balance" };

      setPlacing(true);
      adjustActiveBalance((prev) => prev - input.stake);

      const position: Position = {
        id: crypto.randomUUID(),
        symbol: input.symbol,
        displayName: input.displayName,
        direction: input.direction,
        stake: input.stake,
        entryPrice: input.entryPrice,
        targetProfit: input.targetProfit,
        stopLoss: input.stopLoss,
        winPayout: input.quote.payoutTotal,
        profitPercent: input.quote.profitPercent,
        proposalId: input.quote.proposalId,
        contractDigit: contractDigitForDirection(input.direction, input.barriers),
        openedAt: Date.now(),
        expiresAt:
          Date.now() + Math.max(1, input.durationTicks) * TICK_DURATION_MS,
      };

      setOpenPositions((prev) => [position, ...prev]);
      setPlacing(false);
      return { ok: true };
    },
    [adjustActiveBalance, balanceReady],
  );

  const resolvePosition = useCallback((position: Position, exitPrice: number): ClosedPosition => {
    const lastDigit = getLastDigit(exitPrice);
    const won = isWinningDigit(position.direction, lastDigit, position.contractDigit);
    const profit = won ? position.winPayout - position.stake : -position.stake;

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
        void persistClosedTrades(accountTypeRef.current, closed);

        for (const p of closed) {
          if (p.profit > 0) {
            adjustActiveBalance((b) => b + p.winPayout);
          }
        }

        return prev.filter((p) => p.expiresAt > now);
      });
    },
    [adjustActiveBalance, resolvePosition],
  );

  const resetDemoBalance = useCallback(async (): Promise<{ ok: true } | { ok: false; error: string }> => {
    setResettingDemo(true);
    try {
      const response = await fetch("/api/account/demo/reset", {
        method: "POST",
        credentials: "include",
      });
      const data = (await response.json()) as { balance?: number; error?: string };

      if (!response.ok || typeof data.balance !== "number") {
        return { ok: false, error: data.error ?? "Unable to reset demo balance" };
      }

      skipDemoSyncRef.current = true;
      setDemoBalance(data.balance);
      if (accountTypeRef.current === "demo") {
        setOpenPositions([]);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Unable to reset demo balance" };
    } finally {
      setResettingDemo(false);
    }
  }, []);

  return {
    accountType,
    openPositions,
    closedPositions,
    transactions,
    balance,
    demoBalance,
    realBalance,
    balanceReady,
    resettingDemo,
    sessionStats,
    placing,
    demoStartingBalance: DEMO_STARTING_BALANCE,
    switchAccount,
    depositReal,
    depositViaMpesa,
    withdrawReal,
    placeTrade,
    settleExpired,
    resetDemoBalance,
  };
}
