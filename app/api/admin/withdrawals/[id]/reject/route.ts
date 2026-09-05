import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth/require-admin";
import { rejectWithdrawalRequest } from "@/lib/payments/withdrawals";
import { withdrawalError, withdrawalLog, withdrawalRequestId } from "@/lib/payments/withdrawal-logger";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  const reqId = withdrawalRequestId();
  const { id } = await context.params;

  try {
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    const reason = body.reason?.trim() ?? "";

    withdrawalLog(
      "admin:reject:start",
      { withdrawalId: id, adminEmail: admin.email, reason },
      reqId,
    );
    const result = await rejectWithdrawalRequest(id, reason, reqId);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    withdrawalError("admin:reject:failed", error, { withdrawalId: id }, reqId);
    const message = error instanceof Error ? error.message : "Unable to reject withdrawal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
