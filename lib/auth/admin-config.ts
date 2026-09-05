export const ADMIN_SESSION_COOKIE = "naopro_admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8;

/** @deprecated Use getBootstrapAdminEmail from admin-access */
export function getAdminEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email || "jmumo5618@gmail.com";
}
