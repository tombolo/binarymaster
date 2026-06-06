import { getAdminEmail, isAdminConfigured } from "@/lib/auth/admin-config";

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  if (!isAdminConfigured()) return false;

  const adminEmail = getAdminEmail();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (!adminEmail || !adminPassword) return false;

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== adminEmail) return false;

  return timingSafeEqual(password, adminPassword);
}
