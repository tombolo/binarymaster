import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign up | Pass Trades",
};

export default function SignupPage() {
  return <SignupForm />;
}
