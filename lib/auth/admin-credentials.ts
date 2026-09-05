/**
 * Hardcoded admin dashboard credentials.
 * Separate from trading-platform users in MongoDB.
 */
export const ADMIN_USERNAME = "dfire001";
export const ADMIN_PASSWORD = "dfire5618@132";
export const ADMIN_DISPLAY_NAME = "Admin";

export function verifyAdminCredentials(username: string, password: string): boolean {
  const user = username.trim();
  const pass = password;
  return user === ADMIN_USERNAME && pass === ADMIN_PASSWORD;
}
