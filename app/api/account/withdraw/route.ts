import { NextResponse } from "next/server";

import { MIN_WITHDRAWAL_USD } from "@/lib/account/constants";
import { createWithdrawalRequest } from "@/lib/payments/withdrawals";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { amount?: number };
    const amount = Number(body.amount);

    if (!Number.isFinite(amount) || amount < MIN_WITHDRAWAL_USD) {
      return NextResponse.json(
        { error: `Minimum withdrawal is $${MIN_WITHDRAWAL_USD.toFixed(2)}` },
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
