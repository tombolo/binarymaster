import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { getSessionUser } from "@/lib/auth/session";
import { mpesaLog, mpesaError } from "@/lib/mpesa/logger";
import { getMpesaDepositForUser, reconcilePendingDeposit } from "@/lib/payments/mpesa-deposits";
import { getRealBalance } from "@/lib/account/real-balance";

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const checkoutRequestId = new URL(request.url).searchParams.get("checkoutRequestId")?.trim();
    if (!checkoutRequestId) {
      return NextResponse.json({ error: "checkoutRequestId is required" }, { status: 400 });
    }

    let deposit = await getMpesaDepositForUser(user.id, checkoutRequestId);
    if (!deposit) {
      mpesaLog("api/status:not-found", { userId: user.id, checkoutRequestId });
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 });
    }

    if (deposit.status === "pending") {
      const reconciled = await reconcilePendingDeposit(checkoutRequestId);
      if (reconciled) deposit = reconciled;
    }

    if (deposit.status !== "pending") {
      mpesaLog("api/status:resolved", {
        checkoutRequestId,
        status: deposit.status,
        resultCode: deposit.resultCode,
        resultDesc: deposit.resultDesc,
      });
    }

    const balance =
      deposit.status === "completed" ? await getRealBalance(user.id) : undefined;

    return NextResponse.json({
      status: deposit.status,
      amountUsd: deposit.amountUsd,
      amountKes: deposit.amountKes,
      resultCode: deposit.resultCode,
      resultDesc: deposit.resultDesc,
      mpesaReceiptNumber: deposit.mpesaReceiptNumber,
      balance,
    });
  } catch (error) {
    mpesaError("api/status:failed", error);
    const message = error instanceof Error ? error.message : "Unable to load status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
