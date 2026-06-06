import { NextResponse } from "next/server";

import { approveWithdrawalRequest, rejectWithdrawalRequest } from "@/lib/payments/withdrawals";
import { requireAdmin } from "@/lib/auth/require-admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as { action?: string };

    if (body.action === "approve") {
      const requestRecord = await approveWithdrawalRequest(id);
      return NextResponse.json({ ok: true, withdrawal: requestRecord });
    }

    if (body.action === "reject") {
      const requestRecord = await rejectWithdrawalRequest(id);
      return NextResponse.json({ ok: true, withdrawal: requestRecord });
    }

    return NextResponse.json({ error: "Valid action is required (approve or reject)" }, { status: 400 });
  } catch (error) {
    console.error("[admin/withdrawals PATCH]", error);
    const message = error instanceof Error ? error.message : "Unable to update withdrawal";
    const status =
      message.includes("not found") ||
      message.includes("no longer") ||
      message.includes("Insufficient")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
