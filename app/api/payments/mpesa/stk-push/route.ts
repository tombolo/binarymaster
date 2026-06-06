import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { MIN_DEPOSIT_USD } from "@/lib/account/constants";
import { getUserMpesaPhone } from "@/lib/auth/profile";
import { getSessionUser } from "@/lib/auth/session";
import { isMpesaConfigured, getMpesaConfig, kesToUsd, buildStkDebugSummary, resolveStkShortCodes } from "@/lib/mpesa/config";
import { buildMpesaEnvSnapshot, buildMpesaFailureDebug } from "@/lib/mpesa/env-debug";
import { maskPhone, mpesaLog, mpesaWarn, mpesaError, mpesaRequestId } from "@/lib/mpesa/logger";
import { normalizeMpesaPhone } from "@/lib/mpesa/phone";
import { buildStkPreflightReport, summarizeConfigurationChecks } from "@/lib/mpesa/stk-diagnostics";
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

    const body = (await request.json()) as { amountKes?: number };
    const amountKes = Math.round(Number(body.amountKes));
    const storedPhone = await getUserMpesaPhone(user.id);
    const phone = storedPhone ? normalizeMpesaPhone(storedPhone) : null;

    mpesaLog(
      "api/stk-push:input",
      {
        userId: user.id,
        accountPhone: phone ? maskPhone(phone) : null,
        amountKes,
      },
      reqId,
    );

    if (!phone) {
      return NextResponse.json(
        {
          error: "No M-Pesa phone on your account. Use the number registered when you created your account.",
          debug: { reqId },
        },
        { status: 400 },
      );
    }

    if (!Number.isFinite(amountKes) || amountKes < 1) {
      return NextResponse.json({ error: "Enter a valid amount in KES", debug: { reqId } }, { status: 400 });
    }

    if (amountKes > 150_000) {
      return NextResponse.json({ error: "Amount exceeds M-Pesa limit", debug: { reqId } }, { status: 400 });
    }

    const config = getMpesaConfig();
    const amountUsdPreview = kesToUsd(amountKes, config.kesPerUsd);

    if (amountUsdPreview < MIN_DEPOSIT_USD) {
      return NextResponse.json(
        {
          error: `Minimum deposit is $${MIN_DEPOSIT_USD.toFixed(2)} USD`,
          debug: { reqId },
        },
        { status: 400 },
      );
    }

    const stkDebug = buildStkDebugSummary(config);
    const stkCodes = resolveStkShortCodes(config);
    const preflight = buildStkPreflightReport(
      config,
      phone,
      {
        BusinessShortCode: stkDebug.businessShortCode,
        PartyB: stkDebug.partyB,
        TransactionType: config.transactionType,
        CallBackURL: config.callbackUrl,
        PhoneNumber: phone,
        PartyA: phone,
        Amount: amountKes,
        Timestamp: "(set at send time)",
        AccountReference: user.id.slice(-12),
        TransactionDesc: "Passtrades deposit",
        Password: "[redacted]",
      },
      stkCodes.passwordShortCode,
    );
    const checkSummary = summarizeConfigurationChecks(preflight.configurationChecks);

    mpesaLog(
      "api/stk-push:preflight",
      {
        stk: stkDebug,
        configurationChecks: preflight.configurationChecks,
        checkSummary,
      },
      reqId,
    );

    const amountUsd = kesToUsd(amountKes, config.kesPerUsd);

    mpesaLog(
      "api/stk-push:calling-daraja",
      {
        amountKes,
        amountUsd,
        kesPerUsd: config.kesPerUsd,
        env: config.env,
        baseUrl: config.baseUrl,
        stk: stkDebug,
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
      debug: { reqId, stk: stkDebug, preflight: { configurationChecks: preflight.configurationChecks, checkSummary } },
    });
  } catch (error) {
    mpesaError("api/stk-push:failed", error, { durationMs: Date.now() - startedAt }, reqId);
    const message = error instanceof Error ? error.message : "STK push failed";
    const debug = await buildMpesaFailureDebug({ reqId, failedStep: "stk-push" });

    return NextResponse.json({ error: message, debug }, { status: 500 });
  }
}
