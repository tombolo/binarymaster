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

type Tab = "deposits" | "withdrawals" | "users";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;
const POLL_MS = 4000;

function formatDate(ms: number | null) {
  if (!ms) return "—";
  return new Date(ms).toLocaleString();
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

function formatWithdrawalMpesaDetail(row: AdminWithdrawalRow): string {
  if (row.status === "pending" && row.mpesaResultCode == null) {
    return "Queued to M-Pesa / awaiting callback";
  }

  const code = row.mpesaResultCode;
  const desc = (row.mpesaResultDesc ?? "").toLowerCase();
  if (
    code === 2001 ||
    desc.includes("wrong pin") ||
    desc.includes("initiator information is invalid")
  ) {
    return "B2C failed: invalid initiator / security credential (not the user's PIN). Re-encrypt initiator password with a fresh Daraja production certificate.";
  }
  if (code === 0) {
    return row.mpesaResultDesc ?? "M-Pesa payout completed";
  }
  if (row.mpesaResultDesc) {
    return row.mpesaResultDesc;
  }
  return row.status === "pending" ? "Queued to M-Pesa / awaiting callback" : "Processed";
}

function statusClass(status: string) {
  return `admin-badge admin-badge--${status}`;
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
  >("pending");
  const [depositSearch, setDepositSearch] = useState("");
  const [withdrawalSearch, setWithdrawalSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");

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
  ) {
    setActionId(withdrawalId);
    setError("");
    setNotice("");
    const nextStatus = action === "approve" ? "approved" : "rejected";
    try {
      const response = await fetch(`/api/admin/withdrawals/${withdrawalId}/${action}`, {
        method: "POST",
        credentials: "include",
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        debug?: Record<string, unknown>;
      };
      if (response.status === 401) {
        window.location.assign("/login");
        return;
      }
      if (!response.ok) {
        console.error("[admin-approve] client: failed", { withdrawalId, action, data });
        setError(data.error ?? `Unable to ${action} withdrawal`);
        return;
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
        return;
      }

      const processedAt = Date.now();
      setWithdrawals((prev) => {
        if (withdrawalFilter !== "all" && withdrawalFilter !== nextStatus) {
          return prev.filter((row) => row.id !== withdrawalId);
        }
        return prev.map((row) =>
          row.id === withdrawalId ? { ...row, status: nextStatus, processedAt } : row,
        );
      });
      if (withdrawalFilter !== "all" && withdrawalFilter !== nextStatus) {
        setWithdrawalTotal((prev) => Math.max(0, prev - 1));
      }
      setNotice(data.message ?? "Withdrawal rejected and balance restored.");
      await Promise.all([loadStats(true), loadWithdrawals(false, true)]);
    } catch {
      setError(`Unable to ${action} withdrawal`);
    } finally {
      setActionId(null);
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
    phone: string;
    realBalance: number;
    demoBalance: number;
    isAdmin: boolean;
    alwaysWin: boolean;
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
      setSelectedUser({ ...selectedUser, ...data.user });
      setNotice("User updated.");
    } catch {
      setError("Unable to update user");
    } finally {
      setActionId(null);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      window.location.assign("/login");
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

        {error && <div className="admin-error">{error}</div>}
        {notice && <div className="admin-success">{notice}</div>}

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
                <span className="admin-spinner" aria-hidden />
                Loading deposits…
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--responsive">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>User</th>
                        <th>Phone</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Receipt</th>
                        <th>Details</th>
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
                        deposits.map((deposit) => (
                          <tr key={deposit.id}>
                            <td data-label="Date">{formatDate(deposit.createdAt)}</td>
                            <td data-label="User">
                              <div className="admin-cell-stack">
                                <span>{deposit.userName ?? "Unknown"}</span>
                                <span className="admin-muted">
                                  {deposit.userEmail ?? deposit.userId}
                                </span>
                              </div>
                            </td>
                            <td data-label="Phone">{deposit.phone}</td>
                            <td data-label="Amount">
                              <div className="admin-cell-stack">
                                <span>{formatKes(deposit.amountKes)}</span>
                                <span className="admin-muted">{formatUsd(deposit.amountUsd)}</span>
                              </div>
                            </td>
                            <td data-label="Status">
                              <span className={statusClass(deposit.status)}>{deposit.status}</span>
                            </td>
                            <td data-label="Receipt">{deposit.mpesaReceiptNumber ?? "—"}</td>
                            <td data-label="Details">
                              <div className="admin-cell-stack">
                                <span className="admin-muted">
                                  {deposit.resultDesc ?? "Awaiting M-Pesa callback"}
                                  {deposit.resultCode != null ? ` (${deposit.resultCode})` : ""}
                                </span>
                                {deposit.completedAt ? (
                                  <span className="admin-muted">
                                    Confirmed {formatDate(deposit.completedAt)}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))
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
                { value: "all", label: "All" },
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "rejected", label: "Rejected" },
              ]}
              showing={withdrawals.length}
              total={withdrawalTotal}
            />

            {listLoading && withdrawals.length === 0 ? (
              <div className="admin-loading" role="status">
                <span className="admin-spinner" aria-hidden />
                Loading withdrawals…
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--responsive">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>User</th>
                        <th>Phone</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Details</th>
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
                        withdrawals.map((withdrawal) => (
                          <tr key={withdrawal.id}>
                            <td data-label="Date">{formatDate(withdrawal.createdAt)}</td>
                            <td data-label="User">
                              <div className="admin-cell-stack">
                                <span>{withdrawal.userName ?? "Unknown"}</span>
                                <span className="admin-muted">
                                  {withdrawal.userEmail ?? withdrawal.userId}
                                </span>
                              </div>
                            </td>
                            <td data-label="Phone">{withdrawal.phone ?? "—"}</td>
                            <td data-label="Amount">
                              <div className="admin-cell-stack">
                                <span>{formatKes(withdrawal.amountKes)}</span>
                                <span className="admin-muted">{formatUsd(withdrawal.amountUsd)}</span>
                              </div>
                            </td>
                            <td data-label="Status">
                              <span className={statusClass(withdrawal.status)}>
                                {withdrawal.status}
                              </span>
                            </td>
                            <td data-label="Details">
                              <div className="admin-cell-stack">
                                <span className="admin-muted">
                                  {formatWithdrawalMpesaDetail(withdrawal)}
                                  {withdrawal.mpesaResultCode != null
                                    ? ` (${withdrawal.mpesaResultCode})`
                                    : ""}
                                </span>
                                {withdrawal.mpesaTransactionId ? (
                                  <span className="admin-muted">
                                    TX {withdrawal.mpesaTransactionId}
                                  </span>
                                ) : null}
                                {withdrawal.processedAt ? (
                                  <span className="admin-muted">
                                    {formatDate(withdrawal.processedAt)}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td data-label="Actions">
                              {withdrawal.status === "pending" ? (
                                <div className="admin-row-actions">
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--approve"
                                    disabled={actionId === withdrawal.id}
                                    onClick={() =>
                                      void handleWithdrawalAction(withdrawal.id, "approve")
                                    }
                                  >
                                    {actionId === withdrawal.id ? "Waiting for M-Pesa…" : "Approve & send"}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn admin-btn--reject"
                                    disabled={actionId === withdrawal.id}
                                    onClick={() =>
                                      void handleWithdrawalAction(withdrawal.id, "reject")
                                    }
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="admin-muted">Processed</span>
                              )}
                            </td>
                          </tr>
                        ))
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
              searchPlaceholder="Search name, email, phone…"
              showing={users.length}
              total={userTotal}
            />

            {listLoading && users.length === 0 ? (
              <div className="admin-loading" role="status">
                <span className="admin-spinner" aria-hidden />
                Loading users…
              </div>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table admin-table--responsive">
                    <thead>
                      <tr>
                        <th>Name</th>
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
                          <td colSpan={7} className="admin-empty">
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
                            <td data-label="Name">{user.name}</td>
                            <td data-label="Email">{user.email}</td>
                            <td data-label="Phone">{user.phone ?? "—"}</td>
                            <td data-label="Real balance">{formatUsd(user.realBalance)}</td>
                            <td data-label="Demo balance">{formatUsd(user.demoBalance)}</td>
                            <td data-label="Access">
                              <div className="admin-access-tags">
                                {user.isAdmin ? (
                                  <span className="admin-tag admin-tag--admin">Admin</span>
                                ) : null}
                                {user.alwaysWin ? (
                                  <span className="admin-tag admin-tag--win">Never lose</span>
                                ) : null}
                                {!user.isAdmin && !user.alwaysWin ? (
                                  <span className="admin-muted">Standard</span>
                                ) : null}
                              </div>
                            </td>
                            <td data-label="Joined">
                              {new Date(user.createdAt).toLocaleString()}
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
        <Link href="/">← Back to NAOPRO BINARY</Link>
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
    </>
  );
}
