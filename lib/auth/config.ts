export const SESSION_COOKIE = "passtrades_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const DEV_FALLBACK_SECRET = "passtrades-dev-secret-change-me";

export function getAuthSecret(): string {
  return process.env.AUTH_SECRET?.trim() || DEV_FALLBACK_SECRET;
}
