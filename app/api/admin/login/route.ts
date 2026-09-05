import { NextResponse } from "next/server";

import { isSoleAdminEmail } from "@/lib/auth/admin-access";
import { setAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie } from "@/lib/auth/session";
import { authenticateUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    if (!isSoleAdminEmail(email)) {
      return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 });
    }

    const user = await authenticateUser(email, password);
    if (!user || !isSoleAdminEmail(user.email)) {
      return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 });
    }

    await clearSessionCookie();
    await setAdminSessionCookie({
      kind: "admin",
      email: user.email,
      name: user.name,
    });

    return NextResponse.json({
      admin: { email: user.email, name: user.name },
    });
  } catch (error) {
    console.error("[admin/login]", error);
    return NextResponse.json({ error: "Unable to sign in right now" }, { status: 500 });
  }
}
