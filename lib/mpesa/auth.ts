import { getMpesaConfig, type MpesaConfig } from "@/lib/mpesa/config";
import { maskSecret, mpesaLog, mpesaError } from "@/lib/mpesa/logger";

type TokenCache = {
  cacheKey: string;
  token: string;
  expiresAt: number;
};

let cache: TokenCache | null = null;

function cacheKeyFor(config: MpesaConfig): string {
  return `${config.env}:${config.consumerKey.slice(0, 8)}:${config.baseUrl}`;
}

export function clearMpesaTokenCache(): void {
  cache = null;
  mpesaLog("oauth:cache-cleared");
}

async function fetchAccessToken(config: MpesaConfig): Promise<string> {
  const url = `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`;
  mpesaLog("oauth:request", {
    env: config.env,
    url,
    consumerKey: maskSecret(config.consumerKey),
    shortCode: config.shortCode,
  });

  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString(
    "base64",
  );

  const response = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Basic ${credentials}` },
  });

  const rawText = await response.text();
  let data: {
    access_token?: string;
    error?: string;
    errorMessage?: string;
    error_description?: string;
  };
  try {
    data = JSON.parse(rawText) as typeof data;
  } catch {
    mpesaError("oauth:invalid-json", new Error("Non-JSON response"), {
      status: response.status,
      bodyPreview: rawText.slice(0, 300),
    });
    throw new Error("Invalid OAuth response from M-Pesa");
  }

  const token = data.access_token?.trim();

  mpesaLog("oauth:response", {
    status: response.status,
    ok: response.ok,
    hasToken: Boolean(token),
    tokenLength: token?.length ?? 0,
    error: data.error ?? data.errorMessage ?? data.error_description ?? null,
  });

  if (!response.ok || !token) {
    const msg =
      data.error ??
      data.errorMessage ??
      data.error_description ??
      "Failed to obtain M-Pesa access token";
    throw new Error(
      `${msg}. Check MPESA_CONSUMER_KEY/SECRET and MPESA_ENV (${config.env}) match your Daraja app.`,
    );
  }

  return token;
}

export async function getMpesaAccessToken(options?: { forceRefresh?: boolean }): Promise<string> {
  const config = getMpesaConfig();
  const key = cacheKeyFor(config);
  const now = Date.now();

  if (
    !options?.forceRefresh &&
    cache &&
    cache.cacheKey === key &&
    cache.expiresAt > now + 30_000
  ) {
    mpesaLog("oauth:cache-hit", {
      expiresInSec: Math.round((cache.expiresAt - now) / 1000),
    });
    return cache.token;
  }

  mpesaLog("oauth:cache-miss", { forceRefresh: Boolean(options?.forceRefresh) });
  const token = await fetchAccessToken(config);
  cache = { cacheKey: key, token, expiresAt: now + 3_300_000 };
  mpesaLog("oauth:token-cached", { expiresInSec: 3300, tokenLength: token.length });
  return token;
}

export function isInvalidAccessTokenError(message: string): boolean {
  return /invalid access token/i.test(message);
}
