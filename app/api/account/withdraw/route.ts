import { NextResponse } from "next/server";

import { minWithdrawalLabel, minWithdrawalUsd } from "@/lib/account/constants";
import { createWithdrawalRequest } from "@/lib/payments/withdrawals";
import { getSessionUser } from "@/lib/auth/session";
import { getMpesaConfig, isMpesaConfigured } from "@/lib/mpesa/config";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { amount?: number };
    const amount = Number(body.amount);

    const kesPerUsd = isMpesaConfigured() ? getMpesaConfig().kesPerUsd : 130;
    const minUsd = minWithdrawalUsd(kesPerUsd);
    if (!Number.isFinite(amount) || amount < minUsd) {
      return NextResponse.json(
        { error: `Minimum withdrawal is ${minWithdrawalLabel(kesPerUsd)}` },
        { status: 400 },
      );
    }

    const result = await createWithdrawalRequest(user.id, amount);

    return NextResponse.json({
      ok: true,
      message: result.message,
      request: result.request,
      transaction: result.transaction,
    });
  } catch (error) {
    console.error("[account/withdraw POST]", error);
    const message = error instanceof Error ? error.message : "Unable to submit withdrawal";
    const status =
      message.includes("Insufficient") ||
      message.includes("greater than zero") ||
      message.includes("Minimum")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
