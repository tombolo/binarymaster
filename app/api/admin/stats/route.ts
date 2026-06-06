import { NextResponse } from "next/server";

import { getAdminStats } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/require-admin";

export async function GET() {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  try {
    const stats = await getAdminStats();
    return NextResponse.json({ stats });
  } catch (error) {
    console.error("[admin/stats]", error);
    return NextResponse.json({ error: "Unable to load stats" }, { status: 500 });
  }
}
