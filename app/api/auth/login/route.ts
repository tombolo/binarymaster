import { NextResponse } from "next/server";

import { clearAdminSessionCookie } from "@/lib/auth/admin-session";
import { setSessionCookie } from "@/lib/auth/session";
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
    const password = body.password?.trim() ?? "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email or username, and password are required" },
        { status: 400 },
      );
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
    const status = message.includes("not configured") || message.includes("AUTH_SECRET") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
