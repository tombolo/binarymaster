import { NextResponse } from "next/server";

import { getAdminSessionUser } from "@/lib/auth/admin-session";
import type { AdminSessionUser } from "@/lib/auth/admin-types";

export async function requireAdmin(): Promise<AdminSessionUser | NextResponse> {
  const admin = await getAdminSessionUser();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return admin;
}
