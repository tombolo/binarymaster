import { NextResponse } from "next/server";

import { isSoleAdminEmail } from "@/lib/auth/admin-access";
import { clearAdminSessionCookie, setAdminSessionCookie } from "@/lib/auth/admin-session";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/session";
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

    if (isSoleAdminEmail(user.email)) {
      await clearSessionCookie();
      await setAdminSessionCookie({
        kind: "admin",
        email: user.email,
        name: user.name,
      });
      return NextResponse.json(
        {
          role: "admin",
          redirect: "/admin",
          admin: { email: user.email, name: user.name },
        },
        { status: 201 },
      );
    }

    await clearAdminSessionCookie();
    await setSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    return NextResponse.json(
      {
        role: "user",
        redirect: "/trade",
        user: { id: user.id, email: user.email, name: user.name },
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
      message.includes("already exists") || message.includes("required") || message.includes("valid")
        ? 400
        : message.includes("not configured") || message.includes("AUTH_SECRET")
          ? 503
          : isDbTls
            ? 503
            : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
