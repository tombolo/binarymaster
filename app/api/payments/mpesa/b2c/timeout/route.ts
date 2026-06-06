import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { mpesaLog, mpesaError } from "@/lib/mpesa/logger";
import { processB2cWithdrawalCallback } from "@/lib/payments/withdrawals";
import { withdrawalLog } from "@/lib/payments/withdrawal-logger";

export async function POST(request: Request) {
  const startedAt = Date.now();
  withdrawalLog("b2c-timeout:hit", { url: request.url });
  mpesaLog("api/b2c-timeout:hit", { method: request.method, url: request.url });

  try {
    const rawText = await request.text();
    mpesaLog("api/b2c-timeout:raw-body", {
      length: rawText.length,
      preview: rawText.slice(0, 800),
    });

    let payload: unknown;
    try {
      payload = JSON.parse(rawText);
    } catch (parseError) {
      mpesaError("api/b2c-timeout:invalid-json", parseError, {
        bodyPreview: rawText.slice(0, 300),
      });
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    await processB2cWithdrawalCallback(payload, { timedOut: true });

    mpesaLog("api/b2c-timeout:processed", { durationMs: Date.now() - startedAt });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    mpesaError("api/b2c-timeout:error", error, { durationMs: Date.now() - startedAt });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }
}
