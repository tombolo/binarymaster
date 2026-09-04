import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign up | NAOPRO BINARY",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Join NAOPRO BINARY"
      subtitle="Create your account to access the NAOPRO BINARY platform."
      badge="Early access"
    >
      <SignupForm />
    </AuthShell>
  );
}
