import { NextResponse } from "next/server";

import { isMpesaConfigured } from "@/lib/mpesa/config";

export async function GET() {
  const kesPerUsd = Number(process.env.MPESA_KES_PER_USD ?? "130");
  return NextResponse.json({
    configured: isMpesaConfigured(),
    kesPerUsd: Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130,
  });
}
