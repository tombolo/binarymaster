import { NextResponse } from "next/server";

import { listAdminUsers } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/require-admin";

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  try {
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") ?? "20");
    const offset = Number(searchParams.get("offset") ?? "0");
    const search = searchParams.get("q") ?? "";

    const result = await listAdminUsers({ limit, offset, search });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[admin/users]", error);
    return NextResponse.json({ error: "Unable to load users" }, { status: 500 });
  }
}
