import { NextResponse } from "next/server";

import type { AccountType } from "@/lib/account/types";
import type { ClosedPosition } from "@/lib/dashboard/portfolio";
import { getSessionUser } from "@/lib/auth/session";
import { ensureTradingIndexes, saveClosedTrades } from "@/lib/trading/mongo-history";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      accountType?: AccountType;
      trades?: ClosedPosition[];
    };

    if (body.accountType !== "demo" && body.accountType !== "real") {
      return NextResponse.json({ error: "Valid account type is required" }, { status: 400 });
    }

    if (!Array.isArray(body.trades) || body.trades.length === 0) {
      return NextResponse.json({ error: "Trades are required" }, { status: 400 });
    }

    await ensureTradingIndexes();
    await saveClosedTrades(user.id, body.accountType, body.trades);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[trading/closed POST]", error);
    const message = error instanceof Error ? error.message : "Unable to save closed trades";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
