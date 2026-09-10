import { NextResponse } from "next/server";

import { findUserById, updateAdminUser } from "@/lib/auth/mongo-users";
import { requireAdmin } from "@/lib/auth/require-admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      username?: string;
      phone?: string | null;
      realBalance?: number;
      demoBalance?: number;
      winRatePercent?: number;
      password?: string;
    };

    const patch: {
      name?: string;
      email?: string;
      username?: string;
      phone?: string | null;
      realBalance?: number;
      demoBalance?: number;
      winRatePercent?: number;
      password?: string;
    } = {};

    if (typeof body.name === "string") patch.name = body.name;
    if (typeof body.email === "string") patch.email = body.email;
    if (typeof body.username === "string") patch.username = body.username;
    if (body.phone === null || typeof body.phone === "string") patch.phone = body.phone;
    if (typeof body.realBalance === "number") patch.realBalance = body.realBalance;
    if (typeof body.demoBalance === "number") patch.demoBalance = body.demoBalance;
    if (typeof body.winRatePercent === "number") patch.winRatePercent = body.winRatePercent;
    if (typeof body.password === "string") patch.password = body.password;

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "No changes provided" }, { status: 400 });
    }

    const existing = await findUserById(id);
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updated = await updateAdminUser(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Unable to update user" }, { status: 500 });
    }

    return NextResponse.json({
      user: updated,
      message: "User updated",
    });
  } catch (error) {
    console.error("[admin/users/patch]", error);
    const message = error instanceof Error ? error.message : "Unable to update user";
    const status =
      message.includes("required") ||
      message.includes("valid") ||
      message.includes("exists") ||
      message.includes("non-negative") ||
      message.includes("Password") ||
      message.includes("Username") ||
      message.includes("taken") ||
      message.includes("reserved") ||
      message.includes("Win rate")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
