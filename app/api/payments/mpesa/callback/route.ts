import { NextResponse } from "next/server";

import { processMpesaStkCallback } from "@/lib/payments/mpesa-deposits";

/** Safaricom STK callback — must be a public HTTPS URL. */
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    await processMpesaStkCallback(payload);
    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: "Accepted",
    });
  } catch (error) {
    console.error("[mpesa/callback]", error);
    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: "Accepted",
    });
  }
}
