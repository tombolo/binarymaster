"use client";

import Link from "next/link";
import { DemoAccountCards } from "./DemoAccountCards";
import { useAuthSubmit } from "./useAuthSubmit";

export function SignupForm() {
  const { signIn, error, loading } = useAuthSubmit("/dashboard");

  return (
    <>
      <div className="auth-notice">
        <strong>Registration coming soon</strong>
        <p>
          We&apos;re connecting MongoDB for real accounts. Until then, use a demo login below to
          explore the platform.
        </p>
      </div>

      <DemoAccountCards loading={loading} onSelect={signIn} />

      {error && <div className="auth-error">{error}</div>}

      <div className="auth-signup-disabled">
        <div className="auth-field auth-field--disabled">
          <label>Full name</label>
          <input type="text" placeholder="Your name" disabled />
        </div>
        <div className="auth-field auth-field--disabled">
          <label>Email</label>
          <input type="email" placeholder="you@example.com" disabled />
        </div>
        <div className="auth-field auth-field--disabled">
          <label>Password</label>
          <input type="password" placeholder="At least 8 characters" disabled />
        </div>
        <button type="button" className="auth-submit auth-submit--disabled" disabled>
          Create account (soon)
        </button>
      </div>

      <p className="auth-footer">
        Already have demo access? <Link href="/login">Sign in</Link>
      </p>
    </>
  );
}
