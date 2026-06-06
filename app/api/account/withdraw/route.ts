import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { minWithdrawalLabel, minWithdrawalUsd } from "@/lib/account/constants";
import { createWithdrawalRequest } from "@/lib/payments/withdrawals";
import {
  withdrawalError,
  withdrawalLog,
  withdrawalRequestId,
} from "@/lib/payments/withdrawal-logger";
import { getSessionUser } from "@/lib/auth/session";
import { getMpesaConfig, isMpesaConfigured } from "@/lib/mpesa/config";

export async function POST(request: Request) {
  const reqId = withdrawalRequestId();
  const startedAt = Date.now();

  try {
    const user = await getSessionUser();
    if (!user) {
      withdrawalLog("api:unauthorized", {}, reqId);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { amount?: number };
    const amount = Number(body.amount);

    withdrawalLog(
      "api:start",
      { userId: user.id, email: user.email, amountUsd: amount },
      reqId,
    );

    const kesPerUsd = isMpesaConfigured() ? getMpesaConfig().kesPerUsd : 130;
    const minUsd = minWithdrawalUsd(kesPerUsd);
    if (!Number.isFinite(amount) || amount < minUsd) {
      withdrawalLog("api:rejected-minimum", { amount, minUsd, kesPerUsd }, reqId);
      return NextResponse.json(
        { error: `Minimum withdrawal is ${minWithdrawalLabel(kesPerUsd)}` },
        { status: 400 },
      );
    }

    const result = await createWithdrawalRequest(user.id, amount, reqId);

    withdrawalLog(
      "api:success",
      {
        userId: user.id,
        withdrawalId: result.request.id,
        status: result.request.status,
        transactionStatus: result.transaction.status,
        durationMs: Date.now() - startedAt,
      },
      reqId,
    );

    return NextResponse.json({
      ok: true,
      message: result.message,
      request: result.request,
      transaction: result.transaction,
      debug: { reqId },
    });
  } catch (error) {
    withdrawalError("api:failed", error, { durationMs: Date.now() - startedAt }, reqId);
    const message = error instanceof Error ? error.message : "Unable to submit withdrawal";
    const status =
      message.includes("Insufficient") ||
      message.includes("greater than zero") ||
      message.includes("Minimum") ||
      message.includes("M-Pesa") ||
      message.includes("phone")
        ? 400
        : 500;
    return NextResponse.json({ error: message, debug: { reqId } }, { status });
  }
}
