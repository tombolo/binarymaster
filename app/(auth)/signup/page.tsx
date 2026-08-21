import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign up | CRYPTONIC HUB",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Join CRYPTONIC HUB"
      subtitle="Create your account to access the CRYPTONIC HUB platform."
      badge="Early access"
    >
      <SignupForm />
    </AuthShell>
  );
}
