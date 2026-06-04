import { NextResponse } from "next/server";

import type { Transaction } from "@/lib/dashboard/portfolio";
import { getSessionUser } from "@/lib/auth/session";
import { ensureTradingIndexes, saveTransaction } from "@/lib/trading/mongo-history";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { transaction?: Transaction };

    const tx = body.transaction;
    if (
      !tx ||
      typeof tx.id !== "string" ||
      (tx.type !== "deposit" && tx.type !== "withdraw") ||
      typeof tx.amount !== "number" ||
      typeof tx.createdAt !== "number"
    ) {
      return NextResponse.json({ error: "Valid transaction is required" }, { status: 400 });
    }

    await ensureTradingIndexes();
    await saveTransaction(user.id, tx);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[trading/transactions POST]", error);
    const message = error instanceof Error ? error.message : "Unable to save transaction";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
