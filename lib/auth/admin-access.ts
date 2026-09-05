import { ADMIN_USERNAME } from "@/lib/auth/admin-credentials";

/** Username for the hardcoded admin dashboard account. */
export function getAdminUsername(): string {
  return ADMIN_USERNAME;
}

/** @deprecated Admin is no longer a MongoDB user email. */
export function getBootstrapAdminEmail(): string {
  return ADMIN_USERNAME;
}

/** @deprecated */
export function getSoleAdminEmail(): string {
  return getAdminUsername();
}

export function isAdminUsername(username: string): boolean {
  return username.trim() === ADMIN_USERNAME;
}

/** @deprecated */
export function isBootstrapAdminEmail(email: string): boolean {
  return isAdminUsername(email);
}

/** @deprecated */
export function isSoleAdminEmail(email: string): boolean {
  return isAdminUsername(email);
}
