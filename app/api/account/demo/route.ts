import { NextResponse } from "next/server";

import { getDemoBalance, setDemoBalance } from "@/lib/account/demo-balance";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const balance = await getDemoBalance(user.id);
    return NextResponse.json({ balance });
  } catch (error) {
    console.error("[account/demo GET]", error);
    const message = error instanceof Error ? error.message : "Unable to load demo balance";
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

    const balance = await setDemoBalance(user.id, body.balance);
    return NextResponse.json({ balance });
  } catch (error) {
    console.error("[account/demo PATCH]", error);
    const message = error instanceof Error ? error.message : "Unable to save demo balance";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
