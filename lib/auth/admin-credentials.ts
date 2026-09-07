/**
 * Hardcoded admin dashboard credentials.
 * Separate from trading-platform users in MongoDB.
 */

export type AdminAccount = {
  username: string;
  password: string;
  name: string;
};

export const ADMIN_ACCOUNTS: readonly AdminAccount[] = [
  { username: "dfire001", password: "dfire5618@132", name: "Admin" },
  { username: "kinyalu", password: "Kinyalu.123", name: "Admin" },
] as const;

/** @deprecated Prefer ADMIN_ACCOUNTS / findAdminAccount */
export const ADMIN_USERNAME = ADMIN_ACCOUNTS[0].username;
/** @deprecated Prefer ADMIN_ACCOUNTS / findAdminAccount */
export const ADMIN_PASSWORD = ADMIN_ACCOUNTS[0].password;
/** @deprecated Prefer ADMIN_ACCOUNTS / findAdminAccount */
export const ADMIN_DISPLAY_NAME = ADMIN_ACCOUNTS[0].name;

export function findAdminAccount(username: string, password: string): AdminAccount | null {
  const user = username.trim().toLowerCase();
  const pass = password;
  return (
    ADMIN_ACCOUNTS.find(
      (account) => account.username.toLowerCase() === user && account.password === pass,
    ) ?? null
  );
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  return findAdminAccount(username, password) !== null;
}

export function isReservedAdminUsername(username: string): boolean {
  const normalized = username.trim().toLowerCase();
  return ADMIN_ACCOUNTS.some((account) => account.username.toLowerCase() === normalized);
}
