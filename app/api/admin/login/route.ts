import { NextResponse } from "next/server";

import { findAdminAccount } from "@/lib/auth/admin-credentials";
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

    const admin = findAdminAccount(username, password);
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
    return NextResponse.json({ error: "Unable to sign in right now" }, { status: 500 });
  }
}
