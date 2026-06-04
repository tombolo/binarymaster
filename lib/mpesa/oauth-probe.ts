import { mpesaLog } from "@/lib/mpesa/logger";

const SANDBOX_OAUTH = "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials";
const PRODUCTION_OAUTH = "https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials";

export type OAuthProbeResult = {
  label: "sandbox" | "production";
  ok: boolean;
  status: number;
  statusText?: string;
  bodyLength: number;
  hasToken: boolean;
  bodyPreview?: string;
  networkError?: boolean;
};

function parseToken(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;
  try {
    const data = JSON.parse(trimmed) as { access_token?: string };
    return Boolean(data.access_token?.trim());
  } catch {
    return false;
  }
}

async function probeUrl(
  label: "sandbox" | "production",
  url: string,
  consumerKey: string,
  consumerSecret: string,
): Promise<OAuthProbeResult> {
  const credentials = Buffer.from(`${consumerKey}:${consumerSecret}`, "utf8").toString("base64");

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Basic ${credentials}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    const rawText = await response.text();
    const hasToken = parseToken(rawText);

    const result = {
      label,
      ok: response.ok && hasToken,
      status: response.status,
      statusText: response.statusText,
      bodyLength: rawText.length,
      hasToken,
      bodyPreview: rawText.replace(/\s+/g, " ").trim().slice(0, 120),
    };
    mpesaLog("oauth-probe:result", result);
    return result;
  } catch (error) {
    mpesaLog("oauth-probe:network-error", {
      label,
      error: error instanceof Error ? error.message : String(error),
    });
    return {
      label,
      ok: false,
      status: 0,
      bodyLength: 0,
      hasToken: false,
      networkError: true,
    };
  }
}

/** Test credentials against sandbox and production OAuth endpoints. */
export async function probeMpesaOAuthBoth(
  consumerKey: string,
  consumerSecret: string,
): Promise<OAuthProbeResult[]> {
  return Promise.all([
    probeUrl("sandbox", SANDBOX_OAUTH, consumerKey, consumerSecret),
    probeUrl("production", PRODUCTION_OAUTH, consumerKey, consumerSecret),
  ]);
}

export function oauthProbeHint(
  configuredEnv: string,
  probes: OAuthProbeResult[],
): string {
  const sandbox = probes.find((p) => p.label === "sandbox");
  const production = probes.find((p) => p.label === "production");

  if (sandbox?.ok && !production?.ok) {
    if (configuredEnv === "production") {
      return "Your keys are SANDBOX keys but MPESA_ENV=production on Vercel. Set MPESA_ENV=sandbox and redeploy.";
    }
    return "Sandbox credentials are valid. If deposits fail, check STK shortcode/passkey and callback URL.";
  }

  if (production?.ok && !sandbox?.ok) {
    if (configuredEnv === "sandbox") {
      return "Your keys are PRODUCTION keys but MPESA_ENV=sandbox. Set MPESA_ENV=production and redeploy.";
    }
    return "Production credentials are valid.";
  }

  if (!sandbox?.ok && !production?.ok) {
    if (sandbox?.status === 400 && production?.status === 400) {
      return "Consumer Key or Consumer Secret on Vercel is wrong. Copy fresh values from Daraja → My Apps and redeploy.";
    }
    return "OAuth failed on both environments. Re-copy credentials from Daraja and redeploy.";
  }

  return "OAuth probe inconclusive. Check Vercel logs for [mpesa].";
}
