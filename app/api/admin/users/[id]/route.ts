import { NextResponse } from "next/server";

import { getAdminSessionUser } from "@/lib/auth/admin-session";
import {
  countAdminUsers,
  findUserById,
  updateUserFlags,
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
      isAdmin?: boolean;
      alwaysWin?: boolean;
    };

    const patch: { isAdmin?: boolean; alwaysWin?: boolean } = {};
    if (typeof body.isAdmin === "boolean") patch.isAdmin = body.isAdmin;
    if (typeof body.alwaysWin === "boolean") patch.alwaysWin = body.alwaysWin;

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "Provide isAdmin and/or alwaysWin as boolean values" },
        { status: 400 },
      );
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

    const flags = await updateUserFlags(id, patch);
    if (!flags) {
      return NextResponse.json({ error: "Unable to update user" }, { status: 500 });
    }

    return NextResponse.json({
      id,
      ...flags,
      message: "User updated",
    });
  } catch (error) {
    console.error("[admin/users/patch]", error);
    return NextResponse.json({ error: "Unable to update user" }, { status: 500 });
  }
}
