import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { getSessionUser } from "@/lib/auth/session";
import { isMpesaConfigured, getMpesaConfig, kesToUsd, readEnv } from "@/lib/mpesa/config";
import { buildMpesaEnvSnapshot, buildMpesaFailureDebug } from "@/lib/mpesa/env-debug";
import { maskPhone, mpesaLog, mpesaWarn, mpesaError, mpesaRequestId } from "@/lib/mpesa/logger";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";
import { initiateStkPush } from "@/lib/mpesa/stk-push";
import { createMpesaDeposit } from "@/lib/payments/mpesa-deposits";

export async function POST(request: Request) {
  const reqId = mpesaRequestId();
  const startedAt = Date.now();

  mpesaLog("api/stk-push:start", { vercelEnv: process.env.VERCEL_ENV ?? null }, reqId);
  mpesaLog("api/stk-push:env-snapshot", buildMpesaEnvSnapshot() as unknown as Record<string, unknown>, reqId);

  try {
    if (!isMpesaConfigured()) {
      const snapshot = buildMpesaEnvSnapshot();
      mpesaWarn("api/stk-push:not-configured", snapshot as unknown as Record<string, unknown>, reqId);
      return NextResponse.json(
        {
          error: "M-Pesa is not configured on the server.",
          debug: { reqId, envSnapshot: snapshot },
        },
        { status: 503 },
      );
    }

    const user = await getSessionUser();
    if (!user) {
      mpesaLog("api/stk-push:unauthorized", {}, reqId);
      return NextResponse.json({ error: "Unauthorized", debug: { reqId } }, { status: 401 });
    }

    const body = (await request.json()) as { phone?: string; amountKes?: number };
    const rawPhone = body.phone ?? "";
    const phone = normalizeMpesaPhone(rawPhone);
    const amountKes = Math.round(Number(body.amountKes));

    mpesaLog(
      "api/stk-push:input",
      {
        userId: user.id,
        rawPhone: maskPhone(rawPhone.replace(/\D/g, "") || "empty"),
        normalizedPhone: phone ? maskPhone(phone) : null,
        amountKes,
      },
      reqId,
    );

    if (!phone) {
      return NextResponse.json(
        { error: "Enter a valid M-Pesa number (e.g. 0712345678 or 254712345678)", debug: { reqId } },
        { status: 400 },
      );
    }

    if (!Number.isFinite(amountKes) || amountKes < 1) {
      return NextResponse.json({ error: "Amount must be at least 1 KES", debug: { reqId } }, { status: 400 });
    }

    if (amountKes > 150_000) {
      return NextResponse.json({ error: "Amount exceeds M-Pesa limit", debug: { reqId } }, { status: 400 });
    }

    const config = getMpesaConfig();
    const amountUsd = kesToUsd(amountKes, config.kesPerUsd);

    mpesaLog(
      "api/stk-push:calling-daraja",
      {
        amountKes,
        amountUsd,
        kesPerUsd: config.kesPerUsd,
        env: config.env,
        baseUrl: config.baseUrl,
      },
      reqId,
    );

    const stk = await initiateStkPush(
      {
        phone,
        amountKes,
        accountReference: user.id.slice(-12),
        transactionDesc: "Passtrades deposit",
      },
      reqId,
    );

    const deposit = await createMpesaDeposit({
      userId: user.id,
      checkoutRequestId: stk.checkoutRequestId,
      merchantRequestId: stk.merchantRequestId,
      phone,
      amountKes,
      amountUsd,
    });

    mpesaLog(
      "api/stk-push:success",
      {
        depositId: deposit.id,
        checkoutRequestId: stk.checkoutRequestId,
        merchantRequestId: stk.merchantRequestId,
        customerMessage: stk.customerMessage,
        durationMs: Date.now() - startedAt,
      },
      reqId,
    );

    return NextResponse.json({
      checkoutRequestId: deposit.checkoutRequestId,
      customerMessage: stk.customerMessage,
      amountKes,
      amountUsd,
      debug: { reqId },
    });
  } catch (error) {
    mpesaError("api/stk-push:failed", error, { durationMs: Date.now() - startedAt }, reqId);
    const message = error instanceof Error ? error.message : "STK push failed";
    const debug = await buildMpesaFailureDebug({ reqId, failedStep: "stk-push" });

    return NextResponse.json({ error: message, debug }, { status: 500 });
  }
}
