import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | Trade Vex",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in with your Trade Vex account. Traders open the platform; admins go to the dashboard."
      badge="Live markets"
    >
      <Suspense fallback={<p className="auth-loading">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
