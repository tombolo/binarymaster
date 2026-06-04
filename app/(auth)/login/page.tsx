import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | Pass Trades",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your trading dashboard or use a demo account below."
      badge="Live markets"
    >
      <Suspense fallback={<p className="auth-loading">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
