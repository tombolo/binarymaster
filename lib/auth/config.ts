export const SESSION_COOKIE = "cryptonic_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const DEV_FALLBACK_SECRET = "passtrades-dev-secret-change-me";

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;

  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production");
  }

  return DEV_FALLBACK_SECRET;
}
