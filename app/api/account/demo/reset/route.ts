import { NextResponse } from "next/server";

import { DEMO_STARTING_BALANCE } from "@/lib/account/constants";
import { resetDemoBalance } from "@/lib/account/demo-balance";
import { getSessionUser } from "@/lib/auth/session";

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const balance = await resetDemoBalance(user.id);
    return NextResponse.json({ balance, startingBalance: DEMO_STARTING_BALANCE });
  } catch (error) {
    console.error("[account/demo/reset]", error);
    const message = error instanceof Error ? error.message : "Unable to reset demo balance";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
