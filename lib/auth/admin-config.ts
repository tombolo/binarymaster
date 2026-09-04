export const ADMIN_SESSION_COOKIE = "passtrades_admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8;

/**
 * Optional bootstrap: if set, that existing user is promoted to isAdmin on server start.
 * Day-to-day admin access is the isAdmin flag on the user document — not a separate password.
 */
export function getAdminEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email || null;
}
