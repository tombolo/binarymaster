/**
 * First admin bootstrap email (ADMIN_EMAIL env, default below).
 * Additional admins are granted from the dashboard via users.isAdmin.
 */
const DEFAULT_BOOTSTRAP_ADMIN_EMAIL = "jmumo5618@gmail.com";

export function getBootstrapAdminEmail(): string {
  const fromEnv = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return fromEnv || DEFAULT_BOOTSTRAP_ADMIN_EMAIL;
}

/** @deprecated Use getBootstrapAdminEmail */
export function getSoleAdminEmail(): string {
  return getBootstrapAdminEmail();
}

export function isBootstrapAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === getBootstrapAdminEmail();
}

/** @deprecated Use isBootstrapAdminEmail */
export function isSoleAdminEmail(email: string): boolean {
  return isBootstrapAdminEmail(email);
}
