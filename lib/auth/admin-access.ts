/**
 * Sole account allowed into /admin. Must match a real registered user password.
 * Override with ADMIN_EMAIL env if needed — never grant admin by UI toggle alone.
 */
const DEFAULT_SOLE_ADMIN_EMAIL = "jmumo5618@gmail.com";

export function getSoleAdminEmail(): string {
  const fromEnv = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return fromEnv || DEFAULT_SOLE_ADMIN_EMAIL;
}

export function isSoleAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === getSoleAdminEmail();
}
