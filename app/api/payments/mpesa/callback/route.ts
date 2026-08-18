import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { mpesaLog, mpesaError } from "@/lib/mpesa/logger";
import { processMpesaStkCallback } from "@/lib/payments/mpesa-deposits";

/** Safaricom STK callback — must be a public HTTPS URL. */
export async function GET() {
  return NextResponse.json({ ok: true, service: "mpesa-stk-callback" });
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  mpesaLog("api/callback:hit", {
    method: request.method,
    url: request.url,
  });

  try {
    const rawText = await request.text();
    mpesaLog("api/callback:raw-body", {
      length: rawText.length,
      preview: rawText.slice(0, 800),
    });

    let payload: unknown;
    try {
      payload = JSON.parse(rawText);
    } catch (parseError) {
      mpesaError("api/callback:invalid-json", parseError, {
        bodyPreview: rawText.slice(0, 300),
      });
      return NextResponse.json({
        ResultCode: 0,
        ResultDesc: "Accepted",
      });
    }

    const stk = (payload as { Body?: { stkCallback?: { CheckoutRequestID?: string; ResultCode?: number; ResultDesc?: string } } })
      .Body?.stkCallback;

    mpesaLog("api/callback:parsed", {
      checkoutRequestId: stk?.CheckoutRequestID ?? null,
      resultCode: stk?.ResultCode ?? null,
      resultDesc: stk?.ResultDesc ?? null,
    });

    await processMpesaStkCallback(payload as Parameters<typeof processMpesaStkCallback>[0]);

    mpesaLog("api/callback:processed", { durationMs: Date.now() - startedAt });

    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: "Accepted",
    });
  } catch (error) {
    mpesaError("api/callback:error", error, { durationMs: Date.now() - startedAt });
    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: "Accepted",
    });
  }
}
