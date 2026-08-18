import { NextResponse } from "next/server";

import { listAdminDeposits } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { MpesaDepositStatus } from "@/lib/payments/mpesa-deposits";
import { reconcileRecentPendingDeposits } from "@/lib/payments/mpesa-deposits";

function parseStatus(value: string | null): MpesaDepositStatus | "all" {
  if (value === "pending" || value === "completed" || value === "failed") {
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

    await reconcileRecentPendingDeposits().catch((error) => {
      console.error("[admin/deposits] reconcile", error);
    });

    const result = await listAdminDeposits({ status, limit, offset, search });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[admin/deposits]", error);
    return NextResponse.json({ error: "Unable to load deposits" }, { status: 500 });
  }
}
