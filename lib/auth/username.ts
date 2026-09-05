import { ADMIN_USERNAME } from "@/lib/auth/admin-credentials";

const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;

/** Normalize for storage and lookups (lowercase, trimmed). */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * Validate and normalize a username.
 * Rules: 3–20 chars, start with a letter, only a–z, 0–9, underscore.
 */
export function parseUsername(raw: string): string {
  const username = normalizeUsername(raw);
  if (!username) {
    throw new Error("Username is required");
  }
  if (username.length < 3 || username.length > 20) {
    throw new Error("Username must be 3–20 characters");
  }
  if (!USERNAME_RE.test(username)) {
    throw new Error(
      "Username must start with a letter and use only letters, numbers, and underscores",
    );
  }
  if (username === normalizeUsername(ADMIN_USERNAME)) {
    throw new Error("This username is reserved");
  }
  return username;
}

export function looksLikeEmail(value: string): boolean {
  return value.trim().includes("@");
}
