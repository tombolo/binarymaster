import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth/require-admin";
import { approveWithdrawalRequest } from "@/lib/payments/withdrawals";
import { withdrawalError, withdrawalLog, withdrawalRequestId } from "@/lib/payments/withdrawal-logger";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  const reqId = withdrawalRequestId();
  const { id } = await context.params;

  try {
    withdrawalLog("admin:approve:start", { withdrawalId: id, adminEmail: admin.email }, reqId);
    const result = await approveWithdrawalRequest(id, reqId);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    withdrawalError("admin:approve:failed", error, { withdrawalId: id }, reqId);
    const message = error instanceof Error ? error.message : "Unable to approve withdrawal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
