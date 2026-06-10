import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { getSessionUser } from "@/lib/auth/session";
import { getMpesaConfig, getMpesaB2cConfig, isMpesaB2cConfigured, isMpesaConfigured, readEnv, resolveStkShortCodes, buildStkDebugSummary } from "@/lib/mpesa/config";
import { summarizeConfigurationChecks, verifyStkConfiguration } from "@/lib/mpesa/stk-diagnostics";
import { getMpesaAccessToken, clearMpesaTokenCache } from "@/lib/mpesa/auth";
import { oauthProbeHint, probeMpesaOAuthBoth } from "@/lib/mpesa/oauth-probe";
import { probeB2cApiAccess } from "@/lib/mpesa/b2c-probe";
import { buildMpesaEnvSnapshot } from "@/lib/mpesa/env-debug";
import { maskSecret, mpesaLog, mpesaError, mpesaRequestId } from "@/lib/mpesa/logger";

/** Authenticated OAuth smoke test — use Vercel logs for full detail. */
export async function GET() {
  const reqId = mpesaRequestId();
  try {
    mpesaLog("api/diagnose:start", buildMpesaEnvSnapshot() as unknown as Record<string, unknown>, reqId);

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const consumerKey = readEnv("MPESA_CONSUMER_KEY");
    const consumerSecret = readEnv("MPESA_CONSUMER_SECRET");
    const mpesaEnvRaw = readEnv("MPESA_ENV") || "sandbox";

    if (!consumerKey || !consumerSecret || !readEnv("MPESA_CALLBACK_URL")) {
      return NextResponse.json({
        configured: false,
        oauthOk: false,
        envCheck: {
          hasKey: Boolean(consumerKey),
          hasSecret: Boolean(consumerSecret),
          hasCallback: Boolean(readEnv("MPESA_CALLBACK_URL")),
          keyLength: consumerKey.length,
          secretLength: consumerSecret.length,
          mpesaEnv: mpesaEnvRaw,
        },
        hint: "Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, and MPESA_CALLBACK_URL on Vercel, then redeploy.",
      });
    }

    const probes = await probeMpesaOAuthBoth(consumerKey, consumerSecret);
    const probeHint = oauthProbeHint(mpesaEnvRaw.toLowerCase(), probes);

    if (!isMpesaConfigured()) {
      return NextResponse.json({
        configured: false,
        oauthOk: false,
        probes,
        hint: probeHint,
      });
    }

    const config = getMpesaConfig();
    clearMpesaTokenCache();

    let oauthOk = false;
    let oauthError: string | null = null;
    let tokenLength = 0;

    try {
      const token = await getMpesaAccessToken({ forceRefresh: true });
      oauthOk = true;
      tokenLength = token.length;
      mpesaLog("diagnose:oauth-ok", { userId: user.id, tokenLength });
    } catch (error) {
      oauthError = error instanceof Error ? error.message : "OAuth failed";
      mpesaError("diagnose:oauth-failed", error);
    }

    const envSnapshot = buildMpesaEnvSnapshot();
    const stkCodes = resolveStkShortCodes(config);
    const configurationChecks = verifyStkConfiguration(config, "254700000000");
    const b2cConfigured = isMpesaB2cConfigured();
    const b2c =
      b2cConfigured
        ? (() => {
            const cfg = getMpesaB2cConfig();
            return {
              shortCode: cfg.shortCode,
              initiatorName: cfg.initiatorName,
              resultUrl: cfg.resultUrl,
              queueTimeoutUrl: cfg.queueTimeoutUrl,
            };
          })()
        : null;

    let b2cProbe = null;
    if (b2cConfigured && oauthOk) {
      try {
        b2cProbe = await probeB2cApiAccess(reqId);
        mpesaLog("diagnose:b2c-probe", b2cProbe as unknown as Record<string, unknown>, reqId);
      } catch (probeError) {
        mpesaError("diagnose:b2c-probe-failed", probeError, {}, reqId);
        b2cProbe = {
          ok: false,
          httpStatus: 0,
          responseCode: null,
          errorCode: null,
          errorMessage: probeError instanceof Error ? probeError.message : "B2C probe failed",
          hint: "Could not reach B2C API",
          endpoint: "probe-error",
        };
      }
    }

    return NextResponse.json({
      reqId,
      configured: true,
      oauthOk,
      oauthError,
      tokenLength,
      probes,
      envSnapshot,
      envCheck: {
        keyLength: config.consumerKey.length,
        secretLength: config.consumerSecret.length,
        callbackUrl: config.callbackUrl,
        mpesaEnvConfigured: mpesaEnvRaw,
        mpesaEnvResolved: config.env,
      },
      env: config.env,
      baseUrl: config.baseUrl,
      shortCode: config.shortCode,
      storeNumber: config.storeNumber,
      tillNumber: config.tillNumber,
      transactionType: config.transactionType,
      stk: buildStkDebugSummary(config),
      stkBusinessShortCode: stkCodes.businessShortCode,
      stkPartyB: stkCodes.partyB,
      stkMode: stkCodes.mode,
      configurationChecks,
      configurationSummary: summarizeConfigurationChecks(configurationChecks),
      usingSandboxDefaults: config.usingSandboxDefaults,
      consumerKey: maskSecret(config.consumerKey),
      callbackUrl: config.callbackUrl,
      b2cConfigured,
      b2c,
      b2cProbe,
      hint: oauthOk
        ? b2cConfigured
          ? b2cProbe?.ok
            ? "OAuth and B2C API access look good."
            : b2cProbe?.hint ??
              "B2C env vars are set but the payout API call failed — check Vercel logs for [mpesa] b2c-probe."
          : "OAuth works for deposits (STK). Set MPESA_B2C_INITIATOR_NAME and MPESA_B2C_SECURITY_CREDENTIAL to enable till → customer withdrawals."
        : probeHint,
    });
  } catch (error) {
    mpesaError("diagnose:failed", error);
    const message = error instanceof Error ? error.message : "Diagnose failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
