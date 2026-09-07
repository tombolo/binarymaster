import { NextResponse } from "next/server";

import { authenticateAdmin } from "@/lib/auth/admins";
import { setAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      /** Legacy field from older clients */
      email?: string;
    };
    const username = (body.username ?? body.email)?.trim() ?? "";
    const password = body.password ?? "";

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
    }

    const admin = await authenticateAdmin(username, password);
    if (!admin) {
      return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 });
    }

    await clearSessionCookie();
    await setAdminSessionCookie({
      kind: "admin",
      email: admin.username,
      name: admin.name,
    });

    return NextResponse.json({
      admin: { username: admin.username, name: admin.name },
      redirect: "/admin",
    });
  } catch (error) {
    console.error("[admin/login]", error);
    const message = error instanceof Error ? error.message : "Unable to sign in right now";
    const status = message.includes("not configured") || message.includes("MONGODB") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
