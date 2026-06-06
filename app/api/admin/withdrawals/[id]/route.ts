import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { approveWithdrawalRequest, rejectWithdrawalRequest } from "@/lib/payments/withdrawals";
import {
  withdrawalError,
  withdrawalLog,
  withdrawalRequestId,
} from "@/lib/payments/withdrawal-logger";
import { requireAdmin } from "@/lib/auth/require-admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const reqId = withdrawalRequestId();
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { action?: string };

    withdrawalLog("admin:action", { withdrawalId: id, action: body.action ?? null }, reqId);

    if (body.action === "approve") {
      const requestRecord = await approveWithdrawalRequest(id, reqId);
      withdrawalLog(
        "admin:approve-success",
        { withdrawalId: id, status: requestRecord.status },
        reqId,
      );
      return NextResponse.json({ ok: true, withdrawal: requestRecord, debug: { reqId } });
    }

    if (body.action === "reject") {
      const requestRecord = await rejectWithdrawalRequest(id, reqId);
      withdrawalLog(
        "admin:reject-success",
        { withdrawalId: id, status: requestRecord.status },
        reqId,
      );
      return NextResponse.json({ ok: true, withdrawal: requestRecord, debug: { reqId } });
    }

    return NextResponse.json({ error: "Valid action is required (approve or reject)" }, { status: 400 });
  } catch (error) {
    withdrawalError("admin:failed", error, {}, reqId);
    const message = error instanceof Error ? error.message : "Unable to update withdrawal";
    const status =
      message.includes("not found") ||
      message.includes("no longer") ||
      message.includes("Insufficient") ||
      message.includes("M-Pesa") ||
      message.includes("phone")
        ? 400
        : 500;
    return NextResponse.json({ error: message, debug: { reqId } }, { status });
  }
}
