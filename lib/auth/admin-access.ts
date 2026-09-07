import { ADMIN_USERNAME, isReservedAdminUsername } from "@/lib/auth/admin-credentials";

/** Username for the primary seeded admin dashboard account. */
export function getAdminUsername(): string {
  return ADMIN_USERNAME;
}

/** @deprecated Admin is not a trading-user email. */
export function getBootstrapAdminEmail(): string {
  return ADMIN_USERNAME;
}

/** @deprecated */
export function getSoleAdminEmail(): string {
  return getAdminUsername();
}

export function isAdminUsername(username: string): boolean {
  return isReservedAdminUsername(username);
}

/** @deprecated */
export function isBootstrapAdminEmail(email: string): boolean {
  return isAdminUsername(email);
}

/** @deprecated */
export function isSoleAdminEmail(email: string): boolean {
  return isAdminUsername(email);
}
