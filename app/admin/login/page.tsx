import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/AuthShell";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import "@/app/(auth)/auth.css";

export const metadata: Metadata = {
  title: "Admin sign in | Pass Trades",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <AuthShell
      title="Admin access"
      subtitle="Sign in with your admin credentials to view deposits and account balances."
      badge="Operations"
    >
      <AdminLoginForm />
    </AuthShell>
  );
}
