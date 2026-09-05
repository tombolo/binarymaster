import { NextResponse } from "next/server";

import { getAdminSessionUser } from "@/lib/auth/admin-session";
import {
  countAdminUsers,
  findUserById,
  updateAdminUser,
} from "@/lib/auth/mongo-users";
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
      phone?: string | null;
      realBalance?: number;
      demoBalance?: number;
      isAdmin?: boolean;
      alwaysWin?: boolean;
      password?: string;
    };

    const patch: {
      name?: string;
      email?: string;
      phone?: string | null;
      realBalance?: number;
      demoBalance?: number;
      isAdmin?: boolean;
      alwaysWin?: boolean;
      password?: string;
    } = {};

    if (typeof body.name === "string") patch.name = body.name;
    if (typeof body.email === "string") patch.email = body.email;
    if (body.phone === null || typeof body.phone === "string") patch.phone = body.phone;
    if (typeof body.realBalance === "number") patch.realBalance = body.realBalance;
    if (typeof body.demoBalance === "number") patch.demoBalance = body.demoBalance;
    if (typeof body.isAdmin === "boolean") patch.isAdmin = body.isAdmin;
    if (typeof body.alwaysWin === "boolean") patch.alwaysWin = body.alwaysWin;
    if (typeof body.password === "string") patch.password = body.password;

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "No changes provided" }, { status: 400 });
    }

    const existing = await findUserById(id);
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (patch.isAdmin === false && existing.isAdmin) {
      const adminCount = await countAdminUsers();
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Cannot remove the last admin. Promote another user first." },
          { status: 400 },
        );
      }

      const session = await getAdminSessionUser();
      if (session && session.email === existing.email) {
        return NextResponse.json(
          { error: "You cannot remove your own admin access while signed in." },
          { status: 400 },
        );
      }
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
      message.includes("Admin")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
