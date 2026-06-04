import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/session";
import { ensureTradingIndexes, getTradeHistory } from "@/lib/trading/mongo-history";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureTradingIndexes();
    const history = await getTradeHistory(user.id);
    return NextResponse.json(history);
  } catch (error) {
    console.error("[trading/history GET]", error);
    const message = error instanceof Error ? error.message : "Unable to load trade history";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
