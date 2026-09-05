"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuthSubmit } from "./useAuthSubmit";

export function SignupForm() {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { signUp, error, loading } = useAuthSubmit("/trade");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    await signUp(name, username, email, phone, password);
  }

  return (
    <>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="auth-error">{error}</div>}

        <div className="auth-field">
          <label htmlFor="signup-name">Full name</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              👤
            </span>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-username">Username</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              @
            </span>
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              placeholder="Choose a unique username"
              value={username}
              onChange={(event) => setUsername(event.target.value.replace(/\s/g, ""))}
              minLength={3}
              maxLength={20}
              pattern="[A-Za-z][A-Za-z0-9_]{2,19}"
              title="3–20 characters: start with a letter, then letters, numbers, or underscores"
              required
            />
          </div>
          <p className="auth-field-hint">Letters, numbers, and underscores. Must be unique.</p>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-email">Email address</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              ✉
            </span>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-phone">M-Pesa phone number</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              📱
            </span>
            <input
              id="signup-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0712345678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              🔒
            </span>
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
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
              Creating account…
            </>
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <p className="auth-footer">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </>
  );
}
