import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/session";
import { isMpesaConfigured, getMpesaConfig, kesToUsd } from "@/lib/mpesa/config";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";
import { initiateStkPush } from "@/lib/mpesa/stk-push";
import { createMpesaDeposit } from "@/lib/payments/mpesa-deposits";

export async function POST(request: Request) {
  try {
    if (!isMpesaConfigured()) {
      return NextResponse.json(
        {
          error:
            "M-Pesa is not configured on the server. Add MPESA_* variables to .env.local.",
        },
        { status: 503 },
      );
    }

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { phone?: string; amountKes?: number };
    const phone = normalizeMpesaPhone(body.phone ?? "");
    const amountKes = Math.round(Number(body.amountKes));

    if (!phone) {
      return NextResponse.json(
        { error: "Enter a valid M-Pesa number (e.g. 0712345678 or 254712345678)" },
        { status: 400 },
      );
    }

    if (!Number.isFinite(amountKes) || amountKes < 1) {
      return NextResponse.json(
        { error: "Amount must be at least 1 KES" },
        { status: 400 },
      );
    }

    if (amountKes > 150_000) {
      return NextResponse.json({ error: "Amount exceeds M-Pesa limit" }, { status: 400 });
    }

    const config = getMpesaConfig();
    const amountUsd = kesToUsd(amountKes, config.kesPerUsd);

    const stk = await initiateStkPush({
      phone,
      amountKes,
      accountReference: user.id.slice(-12),
      transactionDesc: "Passtrades deposit",
    });

    const deposit = await createMpesaDeposit({
      userId: user.id,
      checkoutRequestId: stk.checkoutRequestId,
      merchantRequestId: stk.merchantRequestId,
      phone,
      amountKes,
      amountUsd,
    });

    return NextResponse.json({
      checkoutRequestId: deposit.checkoutRequestId,
      customerMessage: stk.customerMessage,
      amountKes,
      amountUsd,
    });
  } catch (error) {
    console.error("[mpesa/stk-push]", error);
    const message = error instanceof Error ? error.message : "STK push failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
