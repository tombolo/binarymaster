import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign up | Trade Vex",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Join Trade Vex"
      subtitle="Create your account to access the Trade Vex platform."
      badge="Early access"
    >
      <SignupForm />
    </AuthShell>
  );
}
