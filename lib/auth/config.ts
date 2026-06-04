export const SESSION_COOKIE = "passtrades_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable is required in production");
  }
  return "passtrades-dev-secret-change-me";
}
