"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminLoadMore, AdminPanelToolbar } from "@/components/admin/AdminPanelToolbar";
import { AdminUserDrawer } from "@/components/admin/AdminUserDrawer";
import type {
  AdminDepositRow,
  AdminStats,
  AdminUserRow,
  AdminWithdrawalRow,
} from "@/lib/admin/queries";
import { BRAND_NAME } from "@/lib/brand";

type Tab = "deposits" | "withdrawals" | "users";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;
const POLL_MS = 4000;

function formatDate(ms: number | string | null) {
  if (!ms) return "—";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatUsd(value: number) {
  if (Math.abs(value) > 0 && Math.abs(value) < 0.01) {
    return `$${value.toFixed(4)}`;
  }
  return `$${value.toFixed(2)}`;
}

function formatKes(value: number) {
  return `KSh ${value.toLocaleString()}`;
}

function statusClass(status: string) {
  return `admin-badge admin-badge--${status}`;
}

function depositStatusLabel(status: string) {
  if (status === "completed") return "Completed";
  if (status === "pending") return "Pending";
  if (status === "failed") return "Failed";
  return status;
}

function withdrawalStatusLabel(status: string) {
  if (status === "approved") return "Completed";
  if (status === "pending") return "Pending";
  if (status === "rejected") return "Rejected";
  return status;
}

function depositReason(row: AdminDepositRow): { title: string; detail: string } {
  if (row.status === "completed") {
    return {
      title: "Completed reason",
      detail: row.resultDesc?.trim() || "M-Pesa payment received successfully.",
    };
  }
  if (row.status === "failed") {
    return {
      title: "Failed reason",
      detail: row.resultDesc?.trim() || "M-Pesa did not complete this payment.",
    };
  }
  return {
    title: "Pending reason",
    detail: row.resultDesc?.trim() || "STK push sent — waiting for customer to enter M-Pesa PIN.",
  };
}

function withdrawalReason(row: AdminWithdrawalRow): { title: string; detail: string } {
  if (row.statusReason?.trim()) {
    const text = row.statusReason.trim();
    if (row.status === "rejected") {
      return { title: "Rejection reason", detail: text };
    }
    if (row.status === "pending") {
      return { title: "Pending reason", detail: text };
    }
    return { title: "Status reason", detail: text };
  }

  if (row.status === "pending") {
    return {
      title: "Pending reason",
      detail: "Payout is queued to M-Pesa and waiting for Safaricom to confirm.",
    };
  }

  if (row.status === "rejected") {
    return {
      title: "Rejection reason",
      detail:
        row.mpesaResultDesc?.trim() ||
        "Withdrawal was rejected and the balance was restored.",
    };
  }

  if (row.mpesaResultCode === 0) {
    return {
      title: "Payout confirmed",
      detail: row.mpesaResultDesc?.trim() || "M-Pesa payout completed successfully.",
    };
  }

  if (row.mpesaResultCode != null) {
    return {
      title: "Payout issue",
      detail: row.mpesaResultDesc?.trim() || `M-Pesa returned code ${row.mpesaResultCode}.`,
    };
  }

  return {
    title: "Processing",
    detail: "Approved and queued to M-Pesa — awaiting Safaricom confirmation.",
  };
}

function reasonTone(status: string) {
  if (status === "completed" || status === "approved") return "ok";
  if (status === "pending") return "pending";
  if (status === "failed" || status === "rejected") return "bad";
  return "neutral";
}

function StatusReason({
  status,
  title,
  detail,
  meta,
}: {
  status: string;
  title: string;
  detail: string;
  meta?: string[];
}) {
  const [open, setOpen] = useState(false);
  const extra = meta?.filter(Boolean) ?? [];

  return (
    <button
      type="button"
      className={`admin-reason admin-reason--${reasonTone(status)}${open ? " is-open" : ""}`}
      onClick={() => setOpen((value) => !value)}
      aria-expanded={open}
      title={open ? "Hide details" : detail}
    >
      <span className="admin-reason-title">{title}</span>
      <span className="admin-reason-detail">{detail}</span>
      {open && extra.length > 0 ? (
        <span className="admin-reason-meta">
          {extra.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </span>
      ) : null}
    </button>
  );
}

function CopyText({ value, label }: { value: string | null | undefined; label: string }) {
  const [copied, setCopied] = useState(false);
  const text = value?.trim() ?? "";
  if (!text) return <span className="admin-muted">—</span>;

  return (
    <button
      type="button"
      className="admin-copy"
      title={copied ? "Copied" : `Copy ${label}`}
      onClick={(event) => {
        event.stopPropagation();
        void navigator.clipboard.writeText(text).then(
          () => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1200);
          },
          () => undefined,
        );
      }}
    >
      <span className="admin-copy-value">{text}</span>
      <span className="admin-copy-hint">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function buildListUrl(path: string, params: Record<string, string | number>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    search.set(key, String(value));
  }
  return `${path}?${search.toString()}`;
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("deposits");

  const [depositFilter, setDepositFilter] = useState<"all" | "pending" | "completed" | "failed">(
    "all",
  );
  const [withdrawalFilter, setWithdrawalFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [depositSearch, setDepositSearch] = useState("");
  const [withdrawalSearch, setWithdrawalSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState<{
    id: string;
    userName: string | null;
    amountKes: number;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const depositQuery = useDebouncedValue(depositSearch.trim(), SEARCH_DEBOUNCE_MS);
  const withdrawalQuery = useDebouncedValue(withdrawalSearch.trim(), SEARCH_DEBOUNCE_MS);
  const userQuery = useDebouncedValue(userSearch.trim(), SEARCH_DEBOUNCE_MS);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [deposits, setDeposits] = useState<AdminDepositRow[]>([]);
  const [depositTotal, setDepositTotal] = useState(0);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [withdrawalTotal, setWithdrawalTotal] = useState(0);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userTotal, setUserTotal] = useState(0);
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const [statsLoading, setStatsLoading] = useState(true);
  const [listLoading, setListLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const depositsRef = useRef(deposits);
  const withdrawalsRef = useRef(withdrawals);
  const usersRef = useRef(users);
  const actionIdRef = useRef(actionId);
  depositsRef.current = deposits;
  withdrawalsRef.current = withdrawals;
  usersRef.current = users;
  actionIdRef.current = actionId;

  const loadStats = useCallback(async (silent = false) => {
    if (!silent) setStatsLoading(true);
    try {
      const statsRes = await fetch("/api/admin/stats", { credentials: "include" });
      if (statsRes.status === 401) {
        window.location.assign("/login");
        return;
      }
      if (!statsRes.ok) {
        if (!silent) setError("Unable to load admin stats");
        return;
      }
      const statsData = (await statsRes.json()) as { stats: AdminStats };
      setStats(statsData.stats);
    } catch {
      if (!silent) setError("Unable to load admin stats");
    } finally {
      if (!silent) setStatsLoading(false);
    }
  }, []);

  const loadDeposits = useCallback(
    async (append: boolean, silent = false) => {
      if (!silent) {
        if (append) setLoadingMore(true);
        else setListLoading(true);
      }

      try {
        const offset = append ? depositsRef.current.length : 0;
        const url = buildListUrl("/api/admin/deposits", {
          status: depositFilter,
          limit: PAGE_SIZE,
          offset,
          ...(depositQuery ? { q: depositQuery } : {}),
        });
        const response = await fetch(url, { credentials: "include" });
        if (response.status === 401) {
          window.location.assign("/login");
          return;
        }
        if (!response.ok) {
          if (!silent) setError("Unable to load deposits");
          return;
        }
        const data = (await response.json()) as {
          deposits: AdminDepositRow[];
          total: number;
        };
        setDeposits((prev) => (append ? [...prev, ...data.deposits] : data.deposits));
        setDepositTotal(data.total);
      } catch {
        if (!silent) setError("Unable to load deposits");
      } finally {
        if (!silent) {
          if (append) setLoadingMore(false);
          else setListLoading(false);
        }
      }
    },
    [depositFilter, depositQuery],
  );

  const loadWithdrawals = useCallback(
    async (append: boolean, silent = false) => {
      if (!silent) {
        if (append) setLoadingMore(true);
        else setListLoading(true);
      }

      try {
        const offset = append ? withdrawalsRef.current.length : 0;
        const url = buildListUrl("/api/admin/withdrawals", {
          status: withdrawalFilter,
          limit: PAGE_SIZE,
          offset,
          ...(withdrawalQuery ? { q: withdrawalQuery } : {}),
        });
        const response = await fetch(url, { credentials: "include" });
        if (response.status === 401) {
          window.location.assign("/login");
          return;
        }
        if (!response.ok) {
          if (!silent) setError("Unable to load withdrawals");
          return;
        }
        const data = (await response.json()) as {
          withdrawals: AdminWithdrawalRow[];
          total: number;
        };
        setWithdrawals((prev) => (append ? [...prev, ...data.withdrawals] : data.withdrawals));
        setWithdrawalTotal(data.total);
      } catch {
        if (!silent) setError("Unable to load withdrawals");
      } finally {
        if (!silent) {
          if (append) setLoadingMore(false);
          else setListLoading(false);
        }
      }
    },
    [withdrawalFilter, withdrawalQuery],
  );

  const loadUsers = useCallback(
    async (append: boolean) => {
      if (append) setLoadingMore(true);
      else setListLoading(true);

      try {
        const offset = append ? usersRef.current.length : 0;
        const url = buildListUrl("/api/admin/users", {
          limit: PAGE_SIZE,
          offset,
          ...(userQuery ? { q: userQuery } : {}),
        });
        const response = await fetch(url, { credentials: "include" });
        if (response.status === 401) {
          window.location.assign("/login");
          return;
        }
        if (!response.ok) {
          setError("Unable to load users");
          return;
        }
        const data = (await response.json()) as { users: AdminUserRow[]; total: number };
        setUsers((prev) => (append ? [...prev, ...data.users] : data.users));
        setUserTotal(data.total);
      } catch {
        setError("Unable to load users");
      } finally {
        if (append) setLoadingMore(false);
        else setListLoading(false);
      }
    },
    [userQuery],
  );

  const refreshAll = useCallback(async () => {
    setError("");
    await loadStats();
    if (tab === "deposits") await loadDeposits(false);
    else if (tab === "withdrawals") await loadWithdrawals(false);
    else await loadUsers(false);
  }, [loadDeposits, loadStats, loadUsers, loadWithdrawals, tab]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    void loadDeposits(false);
  }, [depositFilter, depositQuery, loadDeposits]);

  useEffect(() => {
    void loadWithdrawals(false);
  }, [withdrawalFilter, withdrawalQuery, loadWithdrawals]);

  useEffect(() => {
    if (tab !== "users") return;
    void loadUsers(false);
  }, [tab, userQuery, loadUsers]);

  useEffect(() => {
    void fetch(buildListUrl("/api/admin/users", { limit: 1 }), { credentials: "include" })
      .then((r) => r.json())
      .then((d: { total?: number }) => {
        if (typeof d.total === "number") setUserTotal(d.total);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const tick = () => {
      if (document.hidden || actionIdRef.current) return;
      void loadStats(true);
      if (tab === "deposits") void loadDeposits(false, true);
      else if (tab === "withdrawals") void loadWithdrawals(false, true);
    };
    const id = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(id);
  }, [tab, loadStats, loadDeposits, loadWithdrawals]);

  useEffect(() => {
    if (!notice) return;
    // Keep longer notices (callback wait / payout results) visible longer
    const ms = notice.includes("Waiting for Safaricom") || notice.includes("M-Pesa paid")
      ? 20_000
      : 5000;
    const timer = window.setTimeout(() => setNotice(""), ms);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function handleWithdrawalAction(
    withdrawalId: string,
    action: "approve" | "reject",
    reason?: string,
  ): Promise<boolean> {
    setActionId(withdrawalId);
    setError("");
    setNotice("");
    const nextStatus = action === "approve" ? "approved" : "rejected";
    try {
      const response = await fetch(`/api/admin/withdrawals/${withdrawalId}/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "reject" ? { reason: reason ?? "" } : {}),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        debug?: Record<string, unknown>;
        request?: AdminWithdrawalRow;
      };
      if (response.status === 401) {
        window.location.assign("/login");
        return false;
      }
      if (!response.ok) {
        console.error("[admin-approve] client: failed", { withdrawalId, action, data });
        setError(data.error ?? `Unable to ${action} withdrawal`);
        return false;
      }

      if (action === "approve") {
        console.log(
          "[admin-approve] client: Daraja queued payout — polling for final M-Pesa result…",
          { withdrawalId, message: data.message, debug: data.debug },
        );

        setNotice("Queued to M-Pesa. Waiting for Safaricom final result (up to ~60s)…");

        const finalResult = await pollWithdrawalMpesaResult(withdrawalId);
        console.log("[admin-approve] client: poll finished", { withdrawalId, finalResult });

        if (finalResult?.mpesaResultCode === 0) {
          setNotice(
            `M-Pesa paid successfully. TX ${finalResult.mpesaTransactionId ?? "n/a"}`,
          );
        } else if (finalResult && finalResult.mpesaResultCode != null) {
          setError(
            `M-Pesa payout failed (${finalResult.mpesaResultCode}): ${
              finalResult.mpesaResultDesc ?? "see Vercel [b2c-callback] logs"
            }`,
          );
          setNotice("");
        } else {
          setNotice(
            "Still waiting for Safaricom callback. Refresh Withdrawals in a minute — if Result stays empty, check Vercel logs for [b2c-callback].",
          );
        }

        await Promise.all([loadStats(true), loadWithdrawals(false, true)]);
        return true;
      }

      const processedAt = Date.now();
      const statusReason = reason?.trim()
        ? `Rejected by admin: ${reason.trim()}`
        : "Rejected by admin";
      setWithdrawals((prev) => {
        if (withdrawalFilter !== "all" && withdrawalFilter !== nextStatus) {
          return prev.filter((row) => row.id !== withdrawalId);
        }
        return prev.map((row) =>
          row.id === withdrawalId
            ? { ...row, status: nextStatus, processedAt, statusReason }
            : row,
        );
      });
      if (withdrawalFilter !== "all" && withdrawalFilter !== nextStatus) {
        setWithdrawalTotal((prev) => Math.max(0, prev - 1));
      }
      setNotice(data.message ?? "Withdrawal rejected and balance restored.");
      await Promise.all([loadStats(true), loadWithdrawals(false, true)]);
      return true;
    } catch {
      setError(`Unable to ${action} withdrawal`);
      return false;
    } finally {
      setActionId(null);
    }
  }

  function openRejectModal(row: AdminWithdrawalRow) {
    setRejectTarget({
      id: row.id,
      userName: row.userName,
      amountKes: row.amountKes,
    });
    setRejectReason("");
    setRejectError("");
  }

  function closeRejectModal() {
    if (actionId) return;
    setRejectTarget(null);
    setRejectReason("");
    setRejectError("");
  }

  async function confirmRejectWithdrawal() {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError("A rejection reason is required.");
      return;
    }
    setRejectError("");
    const ok = await handleWithdrawalAction(rejectTarget.id, "reject", reason);
    if (ok) {
      setRejectTarget(null);
      setRejectReason("");
    } else {
      setRejectError("Unable to reject this withdrawal. Check the error banner above.");
    }
  }

  async function pollWithdrawalMpesaResult(withdrawalId: string) {
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 3000));
      try {
        const res = await fetch(`/api/admin/withdrawals/${withdrawalId}`, {
          credentials: "include",
        });
        if (!res.ok) continue;
        const body = (await res.json()) as {
          withdrawal?: {
            mpesaResultCode: number | null;
            mpesaResultDesc: string | null;
            mpesaTransactionId: string | null;
            status: string;
          };
        };
        const w = body.withdrawal;
        if (!w) continue;
        if (w.mpesaResultCode != null) {
          return w;
        }
        console.log("[admin-approve] client: still waiting for callback…", {
          withdrawalId,
          status: w.status,
        });
      } catch (err) {
        console.warn("[admin-approve] client: poll error", err);
      }
    }
    return null;
  }

  async function handleUserSave(patch: {
    name: string;
    email: string;
    username: string;
    phone: string;
    realBalance: number;
    demoBalance: number;
    winRatePercent: number;
    password?: string;
  }) {
    if (!selectedUser) return;
    const userId = selectedUser.id;
    setActionId(userId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await response.json()) as {
        error?: string;
        user?: AdminUserRow;
      };
      if (response.status === 401) {
        window.location.assign("/login");
        return;
      }
      if (!response.ok || !data.user) {
        setError(data.error ?? "Unable to update user");
        return;
      }
      setUsers((prev) => prev.map((row) => (row.id === userId ? { ...row, ...data.user } : row)));
      setSelectedUser(null);
      setNotice("User updated successfully.");
    } catch {
      setError("Unable to update user");
    } finally {
      setActionId(null);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
      window.location.assign("/admin/login");
    } catch {
      setLoggingOut(false);
    }
  }

  const headerLoading = statsLoading || listLoading;
  const [nowLabel, setNowLabel] = useState(() =>
    new Date().toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  );

  useEffect(() => {
    const tick = () => {
      setNowLabel(
        new Date().toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      );
    };
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      <AdminHeader
        onRefresh={() => void refreshAll()}
        onLogout={() => void handleLogout()}
        loading={headerLoading}
        loggingOut={loggingOut}
      />

      <main className="admin-page">
        <section className="admin-hero">
          <div className="admin-hero-copy">
            <h1>Admin</h1>
            <p className="admin-hero-sub">
              Deposits, withdrawals, and user access.
            </p>
          </div>
          <div className="admin-hero-meta">
            <span className="admin-hero-meta-label">Local time</span>
            <span className="admin-hero-meta-value">{nowLabel}</span>
          </div>
        </section>

        {error ? (
          <div className="admin-toast admin-toast--error" role="alert">
            <span className="admin-toast-icon" aria-hidden>
              !
            </span>
            <div className="admin-toast-body">
              <strong>Something went wrong</strong>
              <p>{error}</p>
            </div>
            <button type="button" className="admin-toast-dismiss" onClick={() => setError("")} aria-label="Dismiss">
              ×
            </button>
          </div>
        ) : null}
        {notice ? (
          <div className="admin-toast admin-toast--success" role="status">
            <span className="admin-toast-icon" aria-hidden>
              ✓
            </span>
            <div className="admin-toast-body">
              <strong>Success</strong>
              <p>{notice}</p>
            </div>
            <button type="button" className="admin-toast-dismiss" onClick={() => setNotice("")} aria-label="Dismiss">
              ×
            </button>
          </div>
        ) : null}

        {stats && (
          <section className="admin-stats" aria-label="Overview statistics">
            <article className="admin-stat-card">
              <span className="admin-stat-label">Registered users</span>
              <strong className="admin-stat-value">{stats.totalUsers}</strong>
            </article>
            <article className="admin-stat-card">
              <span className="admin-stat-label">Total deposited</span>
              <strong className="admin-stat-value">{formatUsd(stats.totalRealBalanceUsd)}</strong>
              <span className="admin-stat-meta">Completed M-Pesa deposits only</span>
            </article>
            <article className="admin-stat-card">
              <span className="admin-stat-label">Completed deposits</span>
              <strong className="admin-stat-value">{stats.depositsCompleted}</strong>
              <span className="admin-stat-meta">
                {formatKes(stats.totalDepositedKes)} · {formatUsd(stats.totalDepositedUsd)}
              </span>
            </article>
            <article className="admin-stat-card">
              <span className="admin-stat-label">Total withdrawn</span>
              <strong className="admin-stat-value">{formatUsd(stats.totalWithdrawnUsd)}</strong>
              <span className="admin-stat-meta">
                {formatKes(stats.totalWithdrawnKes)} · {stats.withdrawalsApproved} completed
              </span>
            </article>
            <article
              className={
                stats.houseProfitUsd < 0
                  ? "admin-stat-card admin-stat-card--loss"
                  : "admin-stat-card admin-stat-card--profit"
              }
            >
              <span className="admin-stat-label">House profit</span>
              <strong className="admin-stat-value">{formatUsd(stats.houseProfitUsd)}</strong>
              <span className="admin-stat-meta">
                {formatKes(stats.houseProfitKes)} · deposited minus withdrawn
              </span>
            </article>
            <article
              className={
                stats.withdrawalsPending > 0
                  ? "admin-stat-card admin-stat-card--alert"
                  : "admin-stat-card"
              }
            >
              <span className="admin-stat-label">Pending withdrawals</span>
              <strong className="admin-stat-value">{stats.withdrawalsPending}</strong>
              <span className="admin-stat-meta">
                {stats.withdrawalsApproved} approved · {stats.withdrawalsRejected} rejected
              </span>
            </article>
          </section>
        )}

        <div className="admin-tabs" role="tablist" aria-label="Data views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "deposits"}
            className={tab === "deposits" ? "admin-tab admin-tab--active" : "admin-tab"}
            onClick={() => setTab("deposits")}
          >
            Deposits ({depositTotal})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "withdrawals"}
            className={tab === "withdrawals" ? "admin-tab admin-tab--active" : "admin-tab"}
            onClick={() => setTab("withdrawals")}
          >
            Withdrawals ({withdrawalTotal})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "users"}
            className={tab === "users" ? "admin-tab admin-tab--active" : "admin-tab"}
            onClick={() => setTab("users")}
          >
            Users ({userTotal})
          </button>
        </div>

        {tab === "deposits" && (
          <section className="admin-panel" aria-label="Deposits">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">M-Pesa deposits</h2>
              <span className="admin-result-count">{depositTotal} total</span>
            </div>
            <AdminPanelToolbar
              search={depositSearch}
              onSearchChange={setDepositSearch}
              searchPlaceholder="Search user, phone, receipt…"
              filterLabel="Status"
              filterValue={depositFilter}
              onFilterChange={(value) =>
                setDepositFilter(value as typeof depositFilter)
              }
              filterOptions={[
                { value: "all", label: "All" },
                { value: "pending", label: "Pending" },
                { value: "completed", label: "Completed" },
                { value: "failed", label: "Failed" },
              ]}
              showing={deposits.length}
              total={depositTotal}
            />

            {listLoading && deposits.length === 0 ? (
              <div className="admin-loading" role="status">
                <span className="admin-spinner admin-spinner--lg" aria-hidden />
                Loading deposits…
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--responsive admin-table--money">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>User</th>
                        <th>Phone</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Receipt</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deposits.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="admin-empty">
                            No deposits found
                          </td>
                        </tr>
                      ) : (
                        deposits.map((deposit) => {
                          const reason = depositReason(deposit);
                          const meta = [
                            deposit.resultCode != null ? `Code ${deposit.resultCode}` : null,
                            deposit.completedAt ? `Confirmed ${formatDate(deposit.completedAt)}` : null,
                          ].filter(Boolean) as string[];
                          return (
                          <tr key={deposit.id}>
                            <td className="admin-col admin-col--date" data-label="Date">
                              {formatDate(deposit.createdAt)}
                            </td>
                            <td className="admin-col admin-col--user" data-label="User">
                              <div className="admin-cell-stack">
                                <span>{deposit.userName ?? "Unknown"}</span>
                                <span className="admin-muted">
                                  {deposit.userEmail ?? deposit.userId}
                                </span>
                              </div>
                            </td>
                            <td className="admin-col admin-col--phone" data-label="Phone">
                              <CopyText value={deposit.phone} label="phone" />
                            </td>
                            <td className="admin-col admin-col--amount" data-label="Amount">
                              <span className="admin-amount">
                                <span>{formatKes(deposit.amountKes)}</span>
                                <span className="admin-muted">{formatUsd(deposit.amountUsd)}</span>
                              </span>
                            </td>
                            <td className="admin-col admin-col--status" data-label="Status">
                              <span className={statusClass(deposit.status)}>
                                {depositStatusLabel(deposit.status)}
                              </span>
                            </td>
                            <td className="admin-col admin-col--receipt" data-label="Receipt">
                              <CopyText value={deposit.mpesaReceiptNumber} label="receipt" />
                            </td>
                            <td className="admin-col admin-col--reason" data-label="Reason">
                              <StatusReason
                                status={deposit.status}
                                title={reason.title}
                                detail={reason.detail}
                                meta={meta}
                              />
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <AdminLoadMore
                  showing={deposits.length}
                  total={depositTotal}
                  loading={loadingMore}
                  onLoadMore={() => void loadDeposits(true)}
                />
              </>
            )}
          </section>
        )}

        {tab === "withdrawals" && (
          <section className="admin-panel" aria-label="Withdrawals">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">Withdrawal requests</h2>
              <span className="admin-result-count">{withdrawalTotal} total</span>
            </div>
            <AdminPanelToolbar
              search={withdrawalSearch}
              onSearchChange={setWithdrawalSearch}
              searchPlaceholder="Search user, phone…"
              filterLabel="Status"
              filterValue={withdrawalFilter}
              onFilterChange={(value) =>
                setWithdrawalFilter(value as typeof withdrawalFilter)
              }
              filterOptions={[
                { value: "all", label: "All statuses" },
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Completed" },
                { value: "rejected", label: "Rejected" },
              ]}
              showing={withdrawals.length}
              total={withdrawalTotal}
            />

            {listLoading && withdrawals.length === 0 ? (
              <div className="admin-loading" role="status">
                <span className="admin-spinner admin-spinner--lg" aria-hidden />
                Loading withdrawals…
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--responsive admin-table--money">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>User</th>
                        <th>Phone</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Reason</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {withdrawals.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="admin-empty">
                            No withdrawals found
                          </td>
                        </tr>
                      ) : (
                        withdrawals.map((withdrawal) => {
                          const reason = withdrawalReason(withdrawal);
                          const meta = [
                            withdrawal.mpesaResultCode != null
                              ? `M-Pesa ${withdrawal.mpesaResultCode}`
                              : null,
                            withdrawal.mpesaTransactionId
                              ? `TX ${withdrawal.mpesaTransactionId}`
                              : null,
                            withdrawal.processedAt
                              ? formatDate(withdrawal.processedAt)
                              : null,
                          ].filter(Boolean) as string[];
                          return (
                          <tr key={withdrawal.id}>
                            <td className="admin-col admin-col--date" data-label="Date">
                              {formatDate(withdrawal.createdAt)}
                            </td>
                            <td className="admin-col admin-col--user" data-label="User">
                              <div className="admin-cell-stack">
                                <span>{withdrawal.userName ?? "Unknown"}</span>
                                <span className="admin-muted">
                                  {withdrawal.userEmail ?? withdrawal.userId}
                                </span>
                              </div>
                            </td>
                            <td className="admin-col admin-col--phone" data-label="Phone">
                              <CopyText value={withdrawal.phone} label="phone" />
                            </td>
                            <td className="admin-col admin-col--amount" data-label="Amount">
                              <span className="admin-amount">
                                <span>{formatKes(withdrawal.amountKes)}</span>
                                <span className="admin-muted">{formatUsd(withdrawal.amountUsd)}</span>
                              </span>
                            </td>
                            <td className="admin-col admin-col--status" data-label="Status">
                              <span className={statusClass(withdrawal.status)}>
                                {withdrawalStatusLabel(withdrawal.status)}
                              </span>
                            </td>
                            <td className="admin-col admin-col--reason" data-label="Reason">
                              <StatusReason
                                status={withdrawal.status}
                                title={reason.title}
                                detail={reason.detail}
                                meta={meta}
                              />
                            </td>
                            <td className="admin-col admin-col--actions" data-label="Actions">
                              {withdrawal.status === "pending" ? (
                                <div className="admin-row-actions">
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--approve"
                                    disabled={actionId === withdrawal.id}
                                    title="Approve and send via M-Pesa"
                                    onClick={() =>
                                      void handleWithdrawalAction(withdrawal.id, "approve")
                                    }
                                  >
                                    {actionId === withdrawal.id ? "Waiting…" : "Approve"}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--reject"
                                    disabled={actionId === withdrawal.id}
                                    onClick={() => openRejectModal(withdrawal)}
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="admin-muted">Processed</span>
                              )}
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <AdminLoadMore
                  showing={withdrawals.length}
                  total={withdrawalTotal}
                  loading={loadingMore}
                  onLoadMore={() => void loadWithdrawals(true)}
                />
              </>
            )}
          </section>
        )}

        {tab === "users" && (
          <section className="admin-panel" aria-label="Users">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">User accounts</h2>
              <span className="admin-result-count">{userTotal} total · click a row to edit</span>
            </div>
            <AdminPanelToolbar
              search={userSearch}
              onSearchChange={setUserSearch}
              searchPlaceholder="Search name, username, email, phone…"
              showing={users.length}
              total={userTotal}
            />

            {listLoading && users.length === 0 ? (
              <div className="admin-loading" role="status">
                <span className="admin-spinner admin-spinner--lg" aria-hidden />
                Loading users…
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--responsive admin-table--users">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Username</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Real balance</th>
                        <th>Demo balance</th>
                        <th>Access</th>
                        <th>Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="admin-empty">
                            No users found
                          </td>
                        </tr>
                      ) : (
                        users.map((user) => (
                          <tr
                            key={user.id}
                            className="admin-row--clickable"
                            tabIndex={0}
                            onClick={() => setSelectedUser(user)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setSelectedUser(user);
                              }
                            }}
                          >
                            <td className="admin-col admin-col--name" data-label="Name">{user.name}</td>
                            <td className="admin-col admin-col--username" data-label="Username">{user.username ? `@${user.username}` : "—"}</td>
                            <td className="admin-col admin-col--email" data-label="Email">{user.email}</td>
                            <td className="admin-col admin-col--phone" data-label="Phone">
                              <CopyText value={user.phone} label="phone" />
                            </td>
                            <td className="admin-col admin-col--real" data-label="Real">{formatUsd(user.realBalance)}</td>
                            <td className="admin-col admin-col--demo" data-label="Demo">{formatUsd(user.demoBalance)}</td>
                            <td className="admin-col admin-col--access" data-label="Access">
                              <div className="admin-access-tags">
                                {user.winRatePercent > 0 ? (
                                  <span className="admin-tag admin-tag--win">
                                    Win {user.winRatePercent}%
                                  </span>
                                ) : (
                                  <span className="admin-muted">Standard</span>
                                )}
                              </div>
                            </td>
                            <td className="admin-col admin-col--joined" data-label="Joined">
                              {formatDate(user.createdAt)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <AdminLoadMore
                  showing={users.length}
                  total={userTotal}
                  loading={loadingMore}
                  onLoadMore={() => void loadUsers(true)}
                />
              </>
            )}
          </section>
        )}
      </main>

      <footer className="admin-footer">
        <Link href="/">← Back to {BRAND_NAME}</Link>
        <p className="admin-footer-note">Restricted access</p>
      </footer>

      {selectedUser ? (
        <AdminUserDrawer
          user={selectedUser}
          busy={actionId === selectedUser.id}
          onClose={() => setSelectedUser(null)}
          onSave={handleUserSave}
        />
      ) : null}

      {rejectTarget ? (
        <div className="admin-modal-root" role="presentation">
          <button
            type="button"
            className="admin-modal-backdrop"
            aria-label="Close"
            onClick={closeRejectModal}
          />
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-reject-title"
          >
            <div className="admin-modal-head">
              <div>
                <p className="admin-modal-eyebrow">Reject withdrawal</p>
                <h2 id="admin-reject-title">Add a reason</h2>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn--ghost"
                onClick={closeRejectModal}
                disabled={Boolean(actionId)}
              >
                Close
              </button>
            </div>
            <div className="admin-modal-body">
              <p className="admin-modal-summary">
                {rejectTarget.userName ?? "User"} · {formatKes(rejectTarget.amountKes)}
              </p>
              <p className="admin-muted">
                This reason is saved on the request and shown in the admin dashboard for pending
                and rejected withdrawals.
              </p>
              <label className="admin-field">
                <span>Rejection reason</span>
                <textarea
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  rows={4}
                  maxLength={500}
                  placeholder="e.g. Incomplete KYC, mismatched phone number, suspected fraud…"
                  autoFocus
                />
              </label>
              {rejectError ? <div className="admin-error">{rejectError}</div> : null}
            </div>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn admin-btn--ghost"
                onClick={closeRejectModal}
                disabled={Boolean(actionId)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--reject"
                disabled={Boolean(actionId)}
                onClick={() => void confirmRejectWithdrawal()}
              >
                {actionId === rejectTarget.id ? "Rejecting…" : "Reject & restore balance"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
