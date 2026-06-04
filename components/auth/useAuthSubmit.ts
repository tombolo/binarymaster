"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

export function useAuthSubmit(redirectTo: string) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setError("");
      setLoading(true);

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ email: email.trim(), password: password.trim() }),
        });

        const data = (await response.json()) as { error?: string };

        if (!response.ok) {
          setError(data.error ?? "Unable to sign in");
          return;
        }

        router.push(redirectTo);
        router.refresh();
      } catch {
        setError("Unable to sign in right now. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [redirectTo, router],
  );

  return { signIn, error, setError, loading };
}
