import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth/session";
import { getMpesaConfig, isMpesaConfigured } from "@/lib/mpesa/config";
import { getMpesaAccessToken, clearMpesaTokenCache } from "@/lib/mpesa/auth";
import { maskSecret, mpesaLog, mpesaError } from "@/lib/mpesa/logger";

/** Authenticated OAuth smoke test — use Vercel logs for full detail. */
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isMpesaConfigured()) {
      return NextResponse.json({
        configured: false,
        oauthOk: false,
        hint: "Set all MPESA_* variables on Vercel (Production).",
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

    return NextResponse.json({
      configured: true,
      oauthOk,
      oauthError,
      tokenLength,
      env: config.env,
      baseUrl: config.baseUrl,
      shortCode: config.shortCode,
      usingSandboxDefaults: config.usingSandboxDefaults,
      consumerKey: maskSecret(config.consumerKey),
      callbackUrl: config.callbackUrl,
      hint: oauthOk
        ? config.usingSandboxDefaults
          ? "OAuth works. Using Safaricom sandbox shortcode 174379 + shared passkey with your app keys."
          : "OAuth works. If STK fails, verify shortcode/passkey match your Daraja app."
        : "Fix consumer key/secret and MPESA_ENV (sandbox vs production) on Vercel.",
    });
  } catch (error) {
    mpesaError("diagnose:failed", error);
    const message = error instanceof Error ? error.message : "Diagnose failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
