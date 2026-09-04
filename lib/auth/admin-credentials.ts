/** @deprecated Admin auth uses user.isAdmin in MongoDB. Kept empty for any stale imports. */
export function verifyAdminCredentials(_email: string, _password: string): boolean {
  return false;
}
