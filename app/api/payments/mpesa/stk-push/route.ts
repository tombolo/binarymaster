import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { getSessionUser } from "@/lib/auth/session";
import { isMpesaConfigured, getMpesaConfig, kesToUsd, readEnv } from "@/lib/mpesa/config";
import { maskPhone, mpesaLog, mpesaWarn, mpesaError } from "@/lib/mpesa/logger";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";
import { initiateStkPush } from "@/lib/mpesa/stk-push";
import { createMpesaDeposit } from "@/lib/payments/mpesa-deposits";

export async function POST(request: Request) {
  const startedAt = Date.now();
  mpesaLog("api/stk-push:start");

  try {
    if (!isMpesaConfigured()) {
      mpesaWarn("api/stk-push:not-configured", {
        hasKey: Boolean(readEnv("MPESA_CONSUMER_KEY")),
        hasSecret: Boolean(readEnv("MPESA_CONSUMER_SECRET")),
        hasShortcode: Boolean(readEnv("MPESA_SHORTCODE")),
        hasPasskey: Boolean(readEnv("MPESA_PASSKEY")),
        hasCallback: Boolean(readEnv("MPESA_CALLBACK_URL")),
        mpesaEnv: readEnv("MPESA_ENV") || "sandbox",
      });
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
      mpesaLog("api/stk-push:unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as { phone?: string; amountKes?: number };
    const rawPhone = body.phone ?? "";
    const phone = normalizeMpesaPhone(rawPhone);
    const amountKes = Math.round(Number(body.amountKes));

    mpesaLog("api/stk-push:input", {
      userId: user.id,
      rawPhone: maskPhone(rawPhone.replace(/\D/g, "") || "empty"),
      normalizedPhone: phone ? maskPhone(phone) : null,
      amountKes,
    });

    if (!phone) {
      mpesaLog("api/stk-push:invalid-phone", { rawPhone: rawPhone.slice(0, 20) });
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

    mpesaLog("api/stk-push:calling-daraja", { amountKes, amountUsd, kesPerUsd: config.kesPerUsd });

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

    mpesaLog("api/stk-push:success", {
      depositId: deposit.id,
      checkoutRequestId: stk.checkoutRequestId,
      merchantRequestId: stk.merchantRequestId,
      customerMessage: stk.customerMessage,
      durationMs: Date.now() - startedAt,
    });

    return NextResponse.json({
      checkoutRequestId: deposit.checkoutRequestId,
      customerMessage: stk.customerMessage,
      amountKes,
      amountUsd,
    });
  } catch (error) {
    mpesaError("api/stk-push:failed", error, { durationMs: Date.now() - startedAt });
    const message = error instanceof Error ? error.message : "STK push failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
