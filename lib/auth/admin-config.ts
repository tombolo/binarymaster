export const ADMIN_SESSION_COOKIE = "passtrades_admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8;

export function getAdminEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email || null;
}

export function isAdminConfigured(): boolean {
  const email = getAdminEmail();
  const password = process.env.ADMIN_PASSWORD?.trim();
  return Boolean(email && password);
}
