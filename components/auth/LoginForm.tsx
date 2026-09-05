"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAuthSubmit } from "./useAuthSubmit";

export function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/trade";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { signIn, error, loading } = useAuthSubmit(redirectTo);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    await signIn(identifier, password);
  }

  return (
    <>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="auth-error">{error}</div>}

        <div className="auth-field">
          <label htmlFor="login-identifier">Email or username</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              @
            </span>
            <input
              id="login-identifier"
              name="username"
              type="text"
              inputMode="text"
              autoComplete="username"
              placeholder="email@example.com or your_username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              required
            />
          </div>
          <p className="auth-field-hint">You can sign in with either your email or your username.</p>
        </div>

        <div className="auth-field">
          <label htmlFor="login-password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              🔒
            </span>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              className="auth-input-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? (
            <>
              <span className="auth-spinner" aria-hidden />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <p className="auth-footer">
        New here?{" "}
        <Link href="/signup">Create an account</Link>
      </p>
    </>
  );
}
