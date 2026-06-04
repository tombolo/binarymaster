import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | Pass Trades",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="auth-heading">Loading…</p>}>
      <LoginForm />
    </Suspense>
  );
}
