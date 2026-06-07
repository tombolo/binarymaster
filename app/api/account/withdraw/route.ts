import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { minWithdrawalKes, minWithdrawalLabel } from "@/lib/account/constants";
import { createWithdrawalRequest } from "@/lib/payments/withdrawals";
import {
  withdrawalError,
  withdrawalHttpStatus,
  withdrawalLog,
  withdrawalRequestId,
} from "@/lib/payments/withdrawal-logger";
import { getSessionUser } from "@/lib/auth/session";
import { hasInstantWithdrawals } from "@/lib/auth/privileged-users";
import { isMpesaB2cConfigured, resolveKesPerUsd } from "@/lib/mpesa/config";

export async function POST(request: Request) {
  const reqId = withdrawalRequestId();
  const startedAt = Date.now();

  try {
    const user = await getSessionUser();
    if (!user) {
      withdrawalLog("api:unauthorized", {}, reqId);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { amountKes?: number };
    const amountKes = Math.round(Number(body.amountKes));
    const kesPerUsd = resolveKesPerUsd();

    withdrawalLog(
      "api:start",
      {
        userId: user.id,
        email: user.email,
        amountKes,
        kesPerUsd,
        instantWithdrawal: hasInstantWithdrawals(user.email),
        b2cConfigured: isMpesaB2cConfigured(),
      },
      reqId,
    );

    if (!Number.isFinite(amountKes) || amountKes < minWithdrawalKes(kesPerUsd)) {
      withdrawalLog("api:rejected-minimum", { amountKes, minKes: minWithdrawalKes(kesPerUsd) }, reqId);
      return NextResponse.json(
        { error: `Minimum withdrawal is ${minWithdrawalLabel(kesPerUsd)}`, debug: { reqId } },
        { status: 400 },
      );
    }

    const result = await createWithdrawalRequest(user.id, amountKes, reqId, user.email);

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
      balance: result.balance,
      debug: { reqId },
    });
  } catch (error) {
    withdrawalError("api:failed", error, { durationMs: Date.now() - startedAt }, reqId);
    const message = error instanceof Error ? error.message : "Unable to submit withdrawal";
    const status = withdrawalHttpStatus(message);
    return NextResponse.json({ error: message, debug: { reqId } }, { status });
  }
}
