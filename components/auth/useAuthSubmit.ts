"use client";

import { useCallback, useState } from "react";

export function useAuthSubmit(redirectTo: string) {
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

        const data = (await response.json()) as { error?: string; redirect?: string };

        if (!response.ok) {
          setError(data.error ?? "Unable to sign in");
          return;
        }

        const destination = data.redirect === "/admin" ? "/admin" : redirectTo;
        window.location.assign(destination);
      } catch {
        setError("Unable to sign in right now. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [redirectTo],
  );

  const signUp = useCallback(
    async (name: string, email: string, phone: string, password: string) => {
      setError("");
      setLoading(true);

      try {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
          }),
        });

        const data = (await response.json()) as { error?: string; redirect?: string };

        if (!response.ok) {
          setError(data.error ?? "Unable to create account");
          return;
        }

        const destination = data.redirect === "/admin" ? "/admin" : redirectTo;
        window.location.assign(destination);
      } catch {
        setError("Unable to create account right now. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [redirectTo],
  );

  return { signIn, signUp, error, setError, loading };
}
