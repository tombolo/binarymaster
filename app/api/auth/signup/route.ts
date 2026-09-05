import { NextResponse } from "next/server";

import { clearAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/session";
import { createUser } from "@/lib/auth/users";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      username?: string;
      email?: string;
      password?: string;
      phone?: string;
    };

    const name = body.name?.trim() ?? "";
    const username = body.username?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    const phone = body.phone?.trim() ?? "";

    if (!name || !username || !email || !password || !phone) {
      return NextResponse.json(
        {
          error: "Name, username, email, M-Pesa phone number, and password are required",
        },
        { status: 400 },
      );
    }

    const user = await createUser({ name, username, email, password, phone });

    await clearAdminSessionCookie();
    await clearSessionCookie();
    await setSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username ?? null,
    });

    return NextResponse.json(
      {
        role: "user",
        redirect: "/trade",
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          username: user.username ?? null,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[auth/signup]", error);
    const raw = error instanceof Error ? error.message : "Unable to create account";
    const isDbTls =
      /SSL|TLS|tlsv1|MongoServerSelectionError|MongoNetworkError/i.test(raw);
    const message = isDbTls
      ? "Database connection failed. Restart the app after updating MONGODB_URI, and confirm MongoDB Atlas Network Access allows your IP (0.0.0.0/0 for Vercel)."
      : raw;
    const status =
      message.includes("already") ||
      message.includes("taken") ||
      message.includes("required") ||
      message.includes("valid") ||
      message.includes("Username") ||
      message.includes("reserved")
        ? 400
        : message.includes("not configured") || message.includes("AUTH_SECRET")
          ? 503
          : isDbTls
            ? 503
            : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
