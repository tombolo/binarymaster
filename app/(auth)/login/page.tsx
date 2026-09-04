import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | CRYPTONIC HUB",
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in with your CRYPTONIC HUB account. Admins are redirected to the dashboard."
      badge="Live markets"
    >
      <Suspense fallback={<p className="auth-loading">Loading…</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
