"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { AdminHeader } from "@/components/admin/AdminHeader";
import type { AdminDepositRow, AdminStats, AdminUserRow } from "@/lib/admin/queries";
import type { AdminWithdrawalRow } from "@/lib/payments/withdrawals";

type Tab = "deposits" | "withdrawals" | "users";

function formatDate(ms: number | null) {
  if (!ms) return "—";
  return new Date(ms).toLocaleString();
}

function formatUsd(value: number) {
  return `$${value.toFixed(2)}`;
}

function formatKes(value: number) {
  return `KES ${value.toLocaleString()}`;
}

function statusClass(status: string) {
  return `admin-badge admin-badge--${status}`;
}

export function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("deposits");
  const [depositFilter, setDepositFilter] = useState<"all" | "pending" | "completed" | "failed">(
    "all",
  );
  const [withdrawalFilter, setWithdrawalFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("pending");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [deposits, setDeposits] = useState<AdminDepositRow[]>([]);
  const [depositTotal, setDepositTotal] = useState(0);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [withdrawalTotal, setWithdrawalTotal] = useState(0);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userTotal, setUserTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [actingOnId, setActingOnId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [statsRes, depositsRes, withdrawalsRes, usersRes] = await Promise.all([
        fetch("/api/admin/stats", { credentials: "include" }),
        fetch(`/api/admin/deposits?status=${depositFilter}&limit=100`, {
          credentials: "include",
        }),
        fetch(`/api/admin/withdrawals?status=${withdrawalFilter}&limit=100`, {
          credentials: "include",
        }),
        fetch("/api/admin/users?limit=100", { credentials: "include" }),
      ]);

      if (
        statsRes.status === 401 ||
        depositsRes.status === 401 ||
        withdrawalsRes.status === 401 ||
        usersRes.status === 401
      ) {
        window.location.assign("/login");
        return;
      }

      if (!statsRes.ok || !depositsRes.ok || !withdrawalsRes.ok || !usersRes.ok) {
        setError("Unable to load admin data");
        return;
      }

      const statsData = (await statsRes.json()) as { stats: AdminStats };
      const depositsData = (await depositsRes.json()) as {
        deposits: AdminDepositRow[];
        total: number;
      };
      const withdrawalsData = (await withdrawalsRes.json()) as {
        withdrawals: AdminWithdrawalRow[];
        total: number;
      };
      const usersData = (await usersRes.json()) as { users: AdminUserRow[]; total: number };

      setStats(statsData.stats);
      setDeposits(depositsData.deposits);
      setDepositTotal(depositsData.total);
      setWithdrawals(withdrawalsData.withdrawals);
      setWithdrawalTotal(withdrawalsData.total);
      setUsers(usersData.users);
      setUserTotal(usersData.total);
    } catch {
      setError("Unable to load admin data");
    } finally {
      setLoading(false);
    }
  }, [depositFilter, withdrawalFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleWithdrawalAction(id: string, action: "approve" | "reject") {
    setActingOnId(id);
    setError("");
    try {
      const response = await fetch(`/api/admin/withdrawals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to update withdrawal");
        return;
      }
      await loadData();
    } catch {
      setError("Unable to update withdrawal");
    } finally {
      setActingOnId(null);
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

  return (
    <>
      <AdminHeader
        onRefresh={() => void loadData()}
        onLogout={() => void handleLogout()}
        loading={loading}
        loggingOut={loggingOut}
      />

      <main className="admin-page">
        <section className="admin-hero">
          <p className="admin-hero-eyebrow">Pass Trades · Back office</p>
          <h1>
            <em>Admin</em> dashboard
          </h1>
          <p className="admin-hero-sub">
            Monitor M-Pesa deposits, approve withdrawal requests, and track user balances — all in
            one place.
          </p>
        </section>

        {error && <div className="admin-error">{error}</div>}

        {stats && (
          <section className="admin-stats" aria-label="Overview statistics">
            <article className="admin-stat-card">
              <span className="admin-stat-icon" aria-hidden>
                👥
              </span>
              <span className="admin-stat-label">Registered users</span>
              <strong className="admin-stat-value">{stats.totalUsers}</strong>
            </article>
            <article className="admin-stat-card">
              <span className="admin-stat-icon" aria-hidden>
                💰
              </span>
              <span className="admin-stat-label">Total real balance</span>
              <strong className="admin-stat-value">{formatUsd(stats.totalRealBalanceUsd)}</strong>
            </article>
            <article className="admin-stat-card">
              <span className="admin-stat-icon" aria-hidden>
                ✅
              </span>
              <span className="admin-stat-label">Completed deposits</span>
              <strong className="admin-stat-value">{stats.depositsCompleted}</strong>
              <span className="admin-stat-meta">
                {formatKes(stats.totalDepositedKes)} · {formatUsd(stats.totalDepositedUsd)}
              </span>
            </article>
            <article className="admin-stat-card">
              <span className="admin-stat-icon" aria-hidden>
                ↑
              </span>
              <span className="admin-stat-label">Pending withdrawals</span>
              <strong className="admin-stat-value">{stats.withdrawalsPending}</strong>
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

        {loading ? (
          <div className="admin-loading" role="status">
            <span className="admin-spinner" aria-hidden />
            Loading dashboard…
          </div>
        ) : tab === "deposits" ? (
          <section className="admin-panel" aria-label="Deposits">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">M-Pesa deposits</h2>
            </div>
            <div className="admin-panel-toolbar">
              <label className="admin-filter">
                Status
                <select
                  value={depositFilter}
                  onChange={(event) =>
                    setDepositFilter(event.target.value as typeof depositFilter)
                  }
                >
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </label>
            </div>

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
                        <td data-label="Details" className="admin-muted">
                          {deposit.resultDesc ?? "—"}
                          {deposit.resultCode != null ? ` (${deposit.resultCode})` : ""}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : tab === "withdrawals" ? (
          <section className="admin-panel" aria-label="Withdrawals">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">Withdrawal requests</h2>
            </div>
            <div className="admin-panel-toolbar">
              <label className="admin-filter">
                Status
                <select
                  value={withdrawalFilter}
                  onChange={(event) =>
                    setWithdrawalFilter(event.target.value as typeof withdrawalFilter)
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="all">All</option>
                </select>
              </label>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table admin-table--responsive">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Phone</th>
                    <th>Amount</th>
                    <th>Balance</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="admin-empty">
                        No withdrawal requests found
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
                        <td data-label="Amount">{formatUsd(withdrawal.amount)}</td>
                        <td data-label="Balance">{formatUsd(withdrawal.userRealBalance)}</td>
                        <td data-label="Status">
                          <span className={statusClass(withdrawal.status)}>{withdrawal.status}</span>
                        </td>
                        <td data-label="Actions">
                          {withdrawal.status === "pending" ? (
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-btn admin-btn--approve"
                                disabled={actingOnId === withdrawal.id}
                                onClick={() =>
                                  void handleWithdrawalAction(withdrawal.id, "approve")
                                }
                              >
                                {actingOnId === withdrawal.id ? "…" : "Approve"}
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn--reject"
                                disabled={actingOnId === withdrawal.id}
                                onClick={() =>
                                  void handleWithdrawalAction(withdrawal.id, "reject")
                                }
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="admin-muted">
                              {formatDate(withdrawal.processedAt)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="admin-panel" aria-label="Users">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">User accounts</h2>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table admin-table--responsive">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Real balance</th>
                    <th>Demo balance</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="admin-empty">
                        No users found
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => (
                      <tr key={user.id}>
                        <td data-label="Name">{user.name}</td>
                        <td data-label="Email">{user.email}</td>
                        <td data-label="Phone">{user.phone ?? "—"}</td>
                        <td data-label="Real balance">{formatUsd(user.realBalance)}</td>
                        <td data-label="Demo balance">{formatUsd(user.demoBalance)}</td>
                        <td data-label="Joined">{new Date(user.createdAt).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      <footer className="admin-footer">
        <Link href="/">← Back to Pass Trades home</Link>
      </footer>
    </>
  );
}
