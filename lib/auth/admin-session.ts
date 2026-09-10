import { cookies } from "next/headers";

import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
} from "@/lib/auth/admin-config";
import type { AdminSessionUser } from "@/lib/auth/admin-types";
import { createAdminSessionToken, verifyAdminSessionToken } from "@/lib/auth/admin-token";

export async function getAdminSessionUser(): Promise<AdminSessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyAdminSessionToken(token);
}

export async function setAdminSessionCookie(user: AdminSessionUser) {
  const token = await createAdminSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  // Invalidate legacy cookie names from older deployments / shared projects
  cookieStore.delete("passtrades_admin_session");
  cookieStore.delete("naopro_admin_session");
  cookieStore.delete("cryptonic_admin_session");
}
