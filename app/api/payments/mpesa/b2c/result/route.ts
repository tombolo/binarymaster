import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { mpesaLog, mpesaError } from "@/lib/mpesa/logger";
import { processB2cWithdrawalCallback } from "@/lib/payments/withdrawals";
import { withdrawalLog } from "@/lib/payments/withdrawal-logger";

export async function POST(request: Request) {
  const startedAt = Date.now();
  withdrawalLog("b2c-result:hit", { url: request.url });
  mpesaLog("api/b2c-result:hit", { method: request.method, url: request.url });

  try {
    const rawText = await request.text();
    mpesaLog("api/b2c-result:raw-body", {
      length: rawText.length,
      preview: rawText.slice(0, 800),
    });

    let payload: unknown;
    try {
      payload = JSON.parse(rawText);
    } catch (parseError) {
      mpesaError("api/b2c-result:invalid-json", parseError, {
        bodyPreview: rawText.slice(0, 300),
      });
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    await processB2cWithdrawalCallback(payload);

    mpesaLog("api/b2c-result:processed", { durationMs: Date.now() - startedAt });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    mpesaError("api/b2c-result:error", error, { durationMs: Date.now() - startedAt });
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }
}
