import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign up | Pass Trades",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Join Pass Trades"
      subtitle="Create your account to access the Pass Trades trading dashboard."
      badge="Early access"
    >
      <SignupForm />
    </AuthShell>
  );
}
