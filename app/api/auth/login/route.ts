import { NextResponse } from "next/server";

import { isAdminConfigured } from "@/lib/auth/admin-config";
import { verifyAdminCredentials } from "@/lib/auth/admin-credentials";
import { clearAdminSessionCookie, setAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/session";
import { authenticateUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim() ?? "";
    const password = body.password?.trim() ?? "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    if (isAdminConfigured() && verifyAdminCredentials(email, password)) {
      await clearSessionCookie();
      await setAdminSessionCookie({
        kind: "admin",
        email: email.toLowerCase(),
        name: "Admin",
      });

      return NextResponse.json({
        role: "admin",
        redirect: "/admin",
        admin: { email: email.toLowerCase(), name: "Admin" },
      });
    }

    const user = await authenticateUser(email, password);
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    await clearAdminSessionCookie();
    await setSessionCookie(user);

    return NextResponse.json({ role: "user", redirect: "/trade", user });
  } catch (error) {
    console.error("[auth/login]", error);
    const message = error instanceof Error ? error.message : "Unable to sign in right now";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
