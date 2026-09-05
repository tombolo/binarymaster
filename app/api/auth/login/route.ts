import { NextResponse } from "next/server";

import { isSoleAdminEmail } from "@/lib/auth/admin-access";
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

    const user = await authenticateUser(email, password);
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    // Only the sole admin email gets /admin — and only after a real account password check.
    if (isSoleAdminEmail(user.email)) {
      await clearSessionCookie();
      await setAdminSessionCookie({
        kind: "admin",
        email: user.email,
        name: user.name,
      });

      return NextResponse.json({
        role: "admin",
        redirect: "/admin",
        admin: { email: user.email, name: user.name },
      });
    }

    await clearAdminSessionCookie();
    await setSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    return NextResponse.json({
      role: "user",
      redirect: "/trade",
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (error) {
    console.error("[auth/login]", error);
    const message = error instanceof Error ? error.message : "Unable to sign in right now";
    const status = message.includes("not configured") || message.includes("AUTH_SECRET") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
