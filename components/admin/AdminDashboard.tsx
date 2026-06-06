"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { AdminHeader } from "@/components/admin/AdminHeader";
import type { AdminDepositRow, AdminStats, AdminUserRow } from "@/lib/admin/queries";

type Tab = "deposits" | "users";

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
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [deposits, setDeposits] = useState<AdminDepositRow[]>([]);
  const [depositTotal, setDepositTotal] = useState(0);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userTotal, setUserTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [statsRes, depositsRes, usersRes] = await Promise.all([
        fetch("/api/admin/stats", { credentials: "include" }),
        fetch(`/api/admin/deposits?status=${depositFilter}&limit=100`, {
          credentials: "include",
        }),
        fetch("/api/admin/users?limit=100", { credentials: "include" }),
      ]);

      if (statsRes.status === 401 || depositsRes.status === 401 || usersRes.status === 401) {
        window.location.assign("/login");
        return;
      }

      if (!statsRes.ok || !depositsRes.ok || !usersRes.ok) {
        setError("Unable to load admin data");
        return;
      }

      const statsData = (await statsRes.json()) as { stats: AdminStats };
      const depositsData = (await depositsRes.json()) as {
        deposits: AdminDepositRow[];
        total: number;
      };
      const usersData = (await usersRes.json()) as { users: AdminUserRow[]; total: number };

      setStats(statsData.stats);
      setDeposits(depositsData.deposits);
      setDepositTotal(depositsData.total);
      setUsers(usersData.users);
      setUserTotal(usersData.total);
    } catch {
      setError("Unable to load admin data");
    } finally {
      setLoading(false);
    }
  }, [depositFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
            Monitor M-Pesa deposits, track user balances, and keep an eye on platform activity —
            all in one place.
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
                ⏳
              </span>
              <span className="admin-stat-label">Pending / failed</span>
              <strong className="admin-stat-value">
                {stats.depositsPending} / {stats.depositsFailed}
              </strong>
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
              <table className="admin-table">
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
                        <td>{formatDate(deposit.createdAt)}</td>
                        <td>
                          <div className="admin-cell-stack">
                            <span>{deposit.userName ?? "Unknown"}</span>
                            <span className="admin-muted">
                              {deposit.userEmail ?? deposit.userId}
                            </span>
                          </div>
                        </td>
                        <td>{deposit.phone}</td>
                        <td>
                          <div className="admin-cell-stack">
                            <span>{formatKes(deposit.amountKes)}</span>
                            <span className="admin-muted">{formatUsd(deposit.amountUsd)}</span>
                          </div>
                        </td>
                        <td>
                          <span className={statusClass(deposit.status)}>{deposit.status}</span>
                        </td>
                        <td>{deposit.mpesaReceiptNumber ?? "—"}</td>
                        <td className="admin-muted">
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
        ) : (
          <section className="admin-panel" aria-label="Users">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">User accounts</h2>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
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
                        <td>{user.name}</td>
                        <td>{user.email}</td>
                        <td>{user.phone ?? "—"}</td>
                        <td>{formatUsd(user.realBalance)}</td>
                        <td>{formatUsd(user.demoBalance)}</td>
                        <td>{new Date(user.createdAt).toLocaleString()}</td>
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
