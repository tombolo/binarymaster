import { NextResponse } from "next/server";

import { isAdminConfigured } from "@/lib/auth/admin-config";
import { verifyAdminCredentials } from "@/lib/auth/admin-credentials";
import { setAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    if (!isAdminConfigured()) {
      return NextResponse.json(
        { error: "Admin access is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD." },
        { status: 503 },
      );
    }

    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    if (!verifyAdminCredentials(email, password)) {
      return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 });
    }

    await clearSessionCookie();
    await setAdminSessionCookie({
      kind: "admin",
      email: email.trim().toLowerCase(),
      name: "Admin",
    });

    return NextResponse.json({
      admin: { email: email.trim().toLowerCase(), name: "Admin" },
    });
  } catch (error) {
    console.error("[admin/login]", error);
    return NextResponse.json({ error: "Unable to sign in right now" }, { status: 500 });
  }
}
