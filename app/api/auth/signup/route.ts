import { NextResponse } from "next/server";
import { clearAdminSessionCookie } from "@/lib/auth/admin-session";
import { setSessionCookie } from "@/lib/auth/session";
import { createUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
    };

    const name = body.name?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    const phone = body.phone?.trim() ?? "";

    if (!name || !email || !password || !phone) {
      return NextResponse.json(
        { error: "Name, email, M-Pesa phone number, and password are required" },
        { status: 400 },
      );
    }

    const user = await createUser({ name, email, password, phone });

    await clearAdminSessionCookie();
    await setSessionCookie(user);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("[auth/signup]", error);
    const message = error instanceof Error ? error.message : "Unable to create account";
    const status =
      message.includes("already exists") || message.includes("required") || message.includes("valid")
        ? 400
        : message.includes("not configured")
          ? 503
          : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
