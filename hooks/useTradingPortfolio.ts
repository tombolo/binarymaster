"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEMO_STARTING_BALANCE,
  minDepositLabel,
  minDepositUsd,
  minWithdrawalKes,
  minWithdrawalLabel,
  WITHDRAWALS_LOCKED_MESSAGE,
} from "@/lib/account/constants";
import { contractDigitForDirection, type TradeBarriers } from "@/lib/deriv/contracts";
import type { ContractQuote } from "@/lib/deriv/proposal";
import type { AccountType } from "@/lib/account/types";
import type { ClosedPosition, Position, SessionStats, Transaction } from "@/lib/trade/portfolio";
import { emptySessionStats, sessionStatsFromClosed } from "@/lib/trade/portfolio";
import { settlePositionsWithWinCap } from "@/lib/trade/win-cap";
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

export function useTradingPortfolio(alwaysWinTrades = false) {
  const [accountType, setAccountType] = useState<AccountType>("demo");
  const [openPositions, setOpenPositions] = useState<Position[]>([]);
  const [closedPositions, setClosedPositions] = useState<ClosedPosition[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [demoBalance, setDemoBalance] = useState(DEMO_STARTING_BALANCE);
  const [realBalance, setRealBalance] = useState(0);
  const [balanceReady, setBalanceReady] = useState(false);
  const [withdrawalsLocked, setWithdrawalsLocked] = useState(false);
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
        const realData = (await realRes.json()) as {
          balance?: number;
          withdrawalsLocked?: boolean;
        };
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
          setWithdrawalsLocked(Boolean(realData.withdrawalsLocked));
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
      const data = (await response.json()) as {
        balance?: number;
        withdrawalsLocked?: boolean;
      };
      if (typeof data.balance === "number") {
        skipRealSyncRef.current = true;
        setRealBalance(data.balance);
      }
      if (typeof data.withdrawalsLocked === "boolean") {
        setWithdrawalsLocked(data.withdrawalsLocked);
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
      amountKes: number;
    }    ): Promise<
      | {
          ok: true;
          amountUsd: number;
          amountKes: number;
          customerMessage: string;
          mpesaReceiptNumber?: string | null;
        }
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
        log("stk-push:start", { amountKes: input.amountKes });

        const response = await fetch("/api/payments/mpesa/stk-push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ amountKes: input.amountKes }),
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
        const amountKesRequested = input.amountKes;

        log("poll:start", { checkoutRequestId, maxAttempts: 60 });

        for (let attempt = 0; attempt < 60; attempt += 1) {
          const delayMs = attempt === 0 ? 350 : attempt < 12 ? 650 : 1000;
          await sleep(delayMs);
          const statusRes = await fetch(
            `/api/payments/mpesa/status?checkoutRequestId=${encodeURIComponent(checkoutRequestId)}`,
            { credentials: "include" },
          );
          const statusData = (await statusRes.json()) as {
            status?: string;
            amountUsd?: number;
            amountKes?: number;
            resultCode?: number | null;
            resultDesc?: string | null;
            mpesaReceiptNumber?: string | null;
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

          if (statusData.status !== "pending" || attempt % 4 === 0) {
            log("poll:tick", {
              attempt: attempt + 1,
              paymentStatus: statusData.status ?? null,
              resultDesc: statusData.resultDesc ?? null,
            });
          }

          if (statusData.status === "completed") {
            const amountUsd = statusData.amountUsd ?? data.amountUsd ?? 0;
            const amountKes = statusData.amountKes ?? amountKesRequested;
            skipRealSyncRef.current = true;
            await Promise.all([refreshRealBalance(), refreshTransactions()]);
            log("poll:completed", { amountUsd, amountKes });
            return {
              ok: true,
              amountUsd,
              amountKes,
              customerMessage,
              mpesaReceiptNumber: statusData.mpesaReceiptNumber ?? null,
            };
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
      const minUsd = minDepositUsd();
      if (amount < minUsd) {
        return { ok: false, error: `Minimum deposit is ${minDepositLabel()}` };
      }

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
    async (
      input: { amountKes: number },
    ): Promise<{ ok: true; message: string } | { ok: false; error: string }> => {
      if (!balanceReady) return { ok: false, error: "Balance is still loading" };
      if (withdrawalsLocked) {
        return { ok: false, error: WITHDRAWALS_LOCKED_MESSAGE };
      }
      const kes = Math.round(input.amountKes);
      if (kes < minWithdrawalKes()) {
        return { ok: false, error: `Minimum withdrawal is ${minWithdrawalLabel()}` };
      }

      const log = (step: string, details?: Record<string, unknown>) => {
        console.log(`[withdrawal-client] ${step}`, {
          at: new Date().toISOString(),
          ...(details ?? {}),
        });
      };

      try {
        log("start", { amountKes: kes });

        const response = await fetch("/api/account/withdraw", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ amountKes: kes }),
        });
        const rawText = await response.text();
        let data: {
          message?: string;
          transaction?: Transaction;
          balance?: number;
          error?: string;
          debug?: { reqId?: string };
        };
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          log("invalid-json", { status: response.status, rawPreview: rawText.slice(0, 300) });
          return { ok: false, error: "Invalid response from withdrawal server" };
        }

        log("response", {
          status: response.status,
          ok: response.ok,
          reqId: data.debug?.reqId ?? null,
          error: data.error ?? null,
          message: data.message ?? null,
          transactionStatus: data.transaction?.status ?? null,
        });

        if (!response.ok) {
          console.error("[withdrawal-client] failed", {
            status: response.status,
            error: data.error,
            reqId: data.debug?.reqId,
          });
          return { ok: false, error: data.error ?? "Unable to submit withdrawal" };
        }

        if (data.transaction) {
          setTransactions((prev) => [data.transaction!, ...prev]);
        }

        if (typeof data.balance === "number") {
          skipRealSyncRef.current = true;
          setRealBalance(data.balance);
        } else if (data.transaction) {
          skipRealSyncRef.current = true;
          setRealBalance((prev) =>
            Math.max(0, Math.round((prev - data.transaction!.amount) * 100) / 100),
          );
        }

        return {
          ok: true,
          message: data.message ?? "Withdrawal queued to your M-Pesa number.",
        };
      } catch (error) {
        console.error("[withdrawal-client] network-error", error);
        return { ok: false, error: "Unable to submit withdrawal" };
      }
    },
    [balanceReady, withdrawalsLocked],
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

  const settleExpired = useCallback(
    (currentPrice: number) => {
      const now = Date.now();
      setOpenPositions((prev) => {
        const toClose = prev.filter((p) => p.expiresAt <= now);
        if (toClose.length === 0) return prev;

        setClosedPositions((existing) => {
          const accountType = accountTypeRef.current;
          const closed = settlePositionsWithWinCap(
            toClose,
            currentPrice,
            existing,
            accountType,
            alwaysWinTrades,
          );
          const orderedForList = [...closed].reverse();

          void persistClosedTrades(accountType, closed);
          if (accountType === "real") {
            setWithdrawalsLocked(false);
          }

          for (const p of closed) {
            if (p.profit > 0) {
              adjustActiveBalance((b) => b + p.winPayout);
            }
          }

          return [...orderedForList, ...existing];
        });

        return prev.filter((p) => p.expiresAt > now);
      });
    },
    [adjustActiveBalance, alwaysWinTrades],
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
    withdrawalsLocked,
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
