"use client";

import Link from "next/link";
import { useState } from "react";

export function AdminLoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = (await response.json()) as { error?: string; redirect?: string };

      if (!response.ok) {
        setError(data.error ?? "Invalid admin credentials");
        return;
      }

      window.location.assign(data.redirect ?? "/admin");
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="admin-login-form" onSubmit={(event) => void handleSubmit(event)}>
      {error ? <div className="admin-error">{error}</div> : null}

      <label className="admin-field">
        <span>Username</span>
        <input
          type="text"
          name="username"
          autoComplete="username"
          placeholder="Admin username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
          autoFocus
        />
      </label>

      <label className="admin-field">
        <span>Password</span>
        <div className="admin-login-password">
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            placeholder="Admin password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button
            type="button"
            className="admin-btn admin-btn--ghost"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </label>

      <button type="submit" className="admin-btn admin-btn--primary" disabled={loading}>
        {loading ? "Signing in…" : "Sign in to admin"}
      </button>

      <p className="admin-login-foot">
        Trading account? <Link href="/login">Sign in to the platform</Link>
      </p>
    </form>
  );
}
