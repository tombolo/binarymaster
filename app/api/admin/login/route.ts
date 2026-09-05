import { NextResponse } from "next/server";

import {
  ADMIN_DISPLAY_NAME,
  ADMIN_USERNAME,
  verifyAdminCredentials,
} from "@/lib/auth/admin-credentials";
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

    if (!verifyAdminCredentials(username, password)) {
      return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 });
    }

    await clearSessionCookie();
    await setAdminSessionCookie({
      kind: "admin",
      email: ADMIN_USERNAME,
      name: ADMIN_DISPLAY_NAME,
    });

    return NextResponse.json({
      admin: { username: ADMIN_USERNAME, name: ADMIN_DISPLAY_NAME },
      redirect: "/admin",
    });
  } catch (error) {
    console.error("[admin/login]", error);
    return NextResponse.json({ error: "Unable to sign in right now" }, { status: 500 });
  }
}
