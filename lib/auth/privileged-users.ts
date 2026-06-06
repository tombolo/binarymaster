const PRIVILEGED_EMAILS = new Set(["chaalaoromo@gmail.com", "ndanumumo93@gmail.com"]);

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isPrivilegedUser(email: string): boolean {
  return PRIVILEGED_EMAILS.has(normalizeEmail(email));
}

export function hasInstantWithdrawals(email: string): boolean {
  return isPrivilegedUser(email);
}

export function hasAlwaysWinTrades(email: string): boolean {
  return isPrivilegedUser(email);
}
