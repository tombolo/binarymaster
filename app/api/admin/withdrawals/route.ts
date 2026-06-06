import { NextResponse } from "next/server";

import { listAdminWithdrawals } from "@/lib/payments/withdrawals";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { WithdrawalStatus } from "@/lib/payments/withdrawals";

function parseStatus(value: string | null): WithdrawalStatus | "all" {
  if (value === "pending" || value === "approved" || value === "rejected") {
    return value;
  }
  return "all";
}

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  try {
    const { searchParams } = new URL(request.url);
    const status = parseStatus(searchParams.get("status"));
    const limit = Number(searchParams.get("limit") ?? "20");
    const offset = Number(searchParams.get("offset") ?? "0");
    const search = searchParams.get("q") ?? "";

    const result = await listAdminWithdrawals({ status, limit, offset, search });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[admin/withdrawals GET]", error);
    return NextResponse.json({ error: "Unable to load withdrawals" }, { status: 500 });
  }
}
