import { NextResponse } from "next/server";

import { authenticateAdmin } from "@/lib/auth/admins";
import { clearAdminSessionCookie, setAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/session";
import { authenticateUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      email?: string;
      username?: string;
      password?: string;
    };
    const identifier =
      body.identifier?.trim() || body.email?.trim() || body.username?.trim() || "";
    const password = body.password ?? "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email or username, and password are required" },
        { status: 400 },
      );
    }

    const admin = await authenticateAdmin(identifier, password);
    if (admin) {
      await clearSessionCookie();
      await setAdminSessionCookie({
        kind: "admin",
        email: admin.username,
        name: admin.name,
      });

      return NextResponse.json({
        role: "admin",
        redirect: "/admin",
        admin: { username: admin.username, name: admin.name },
      });
    }

    const user = await authenticateUser(identifier, password);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email/username or password" },
        { status: 401 },
      );
    }

    await clearAdminSessionCookie();
    await setSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username ?? null,
    });

    return NextResponse.json({
      role: "user",
      redirect: "/trade",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username ?? null,
      },
    });
  } catch (error) {
    console.error("[auth/login]", error);
    const message = error instanceof Error ? error.message : "Unable to sign in right now";
    const status = message.includes("not configured") || message.includes("AUTH_SECRET") || message.includes("MONGODB")
      ? 503
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
