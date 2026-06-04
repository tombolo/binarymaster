import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/session";
import { getMpesaDepositForUser } from "@/lib/payments/mpesa-deposits";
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

    const deposit = await getMpesaDepositForUser(user.id, checkoutRequestId);
    if (!deposit) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 });
    }

    const balance =
      deposit.status === "completed" ? await getRealBalance(user.id) : undefined;

    return NextResponse.json({
      status: deposit.status,
      amountUsd: deposit.amountUsd,
      amountKes: deposit.amountKes,
      resultDesc: deposit.resultDesc,
      mpesaReceiptNumber: deposit.mpesaReceiptNumber,
      balance,
    });
  } catch (error) {
    console.error("[mpesa/status]", error);
    const message = error instanceof Error ? error.message : "Unable to load status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
