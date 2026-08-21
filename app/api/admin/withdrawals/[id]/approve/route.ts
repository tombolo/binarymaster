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
  const startedAt = Date.now();

  console.log("[admin-approve] ▶ start", {
    reqId,
    withdrawalId: id,
    adminEmail: admin.email,
    at: new Date().toISOString(),
  });

  try {
    withdrawalLog("admin:approve:start", { withdrawalId: id, adminEmail: admin.email }, reqId);
    const result = await approveWithdrawalRequest(id, reqId);

    console.log("[admin-approve] ✅ queued to M-Pesa (await callback for final result)", {
      reqId,
      withdrawalId: id,
      durationMs: Date.now() - startedAt,
      message: result.message,
      requestStatus: result.request.status,
      debug: result.debug,
    });

    return NextResponse.json({
      ok: true,
      request: result.request,
      message: result.message,
      debug: result.debug,
    });
  } catch (error) {
    withdrawalError("admin:approve:failed", error, { withdrawalId: id }, reqId);
    const message = error instanceof Error ? error.message : "Unable to approve withdrawal";
    console.error("[admin-approve] ❌ failed", {
      reqId,
      withdrawalId: id,
      durationMs: Date.now() - startedAt,
      error: message,
      stack: error instanceof Error ? error.stack?.split("\n").slice(0, 8) : undefined,
    });
    return NextResponse.json({ error: message, debug: { reqId } }, { status: 400 });
  }
}
