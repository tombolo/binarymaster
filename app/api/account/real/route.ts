import { NextResponse } from "next/server";

import { getRealBalance, setRealBalance } from "@/lib/account/real-balance";
import { getWithdrawalsLockState } from "@/lib/account/withdrawal-lock";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [balance, lock] = await Promise.all([
      getRealBalance(user.id),
      getWithdrawalsLockState(user.id),
    ]);
    return NextResponse.json({
      balance,
      withdrawalsLocked: lock.locked,
      withdrawalsLockedReason: lock.reason,
    });
  } catch (error) {
    console.error("[account/real GET]", error);
    const message = error instanceof Error ? error.message : "Unable to load real balance";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { balance?: number };
    if (typeof body.balance !== "number" || !Number.isFinite(body.balance)) {
      return NextResponse.json({ error: "Valid balance is required" }, { status: 400 });
    }

    const balance = await setRealBalance(user.id, body.balance);
    return NextResponse.json({ balance });
  } catch (error) {
    console.error("[account/real PATCH]", error);
    const message = error instanceof Error ? error.message : "Unable to save real balance";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
