import { NextResponse } from "next/server";

import { getMpesaEnv, isMpesaConfigured, getMpesaConfig, buildStkDebugSummary } from "@/lib/mpesa/config";
import { summarizeConfigurationChecks, verifyStkConfiguration } from "@/lib/mpesa/stk-diagnostics";

export async function GET() {
  const kesPerUsd = Number(process.env.MPESA_KES_PER_USD ?? "130");
  const payload: Record<string, unknown> = {
    configured: isMpesaConfigured(),
    env: getMpesaEnv(),
    kesPerUsd: Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130,
  };

  if (isMpesaConfigured()) {
    try {
      const cfg = getMpesaConfig();
      const checks = verifyStkConfiguration(cfg, "254700000000");
      payload.stk = buildStkDebugSummary(cfg);
      payload.configurationChecks = checks;
      payload.configurationSummary = summarizeConfigurationChecks(checks);
    } catch {
      // ignore config parse errors for public endpoint
    }
  }

  return NextResponse.json(payload);
}
