import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Sign up | ${BRAND_NAME}`,
};

export default function SignupPage() {
  return (
    <AuthShell
      title={`Join ${BRAND_NAME}`}
      subtitle={`Create your account to access the ${BRAND_NAME} platform.`}
      badge="Early access"
    >
      <SignupForm />
    </AuthShell>
  );
}
