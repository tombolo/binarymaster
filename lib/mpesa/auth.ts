import { getMpesaConfig, type MpesaConfig } from "@/lib/mpesa/config";
import { maskSecret, mpesaLog, mpesaError } from "@/lib/mpesa/logger";

type TokenCache = {
  cacheKey: string;
  token: string;
  expiresAt: number;
};

type OAuthPayload = {
  access_token?: string;
  expires_in?: string | number;
  error?: string;
  errorMessage?: string;
  error_description?: string;
};

let cache: TokenCache | null = null;

function cacheKeyFor(config: MpesaConfig): string {
  return `${config.env}:${config.consumerKey.slice(0, 8)}:${config.baseUrl}`;
}

export function clearMpesaTokenCache(): void {
  cache = null;
  mpesaLog("oauth:cache-cleared");
}

function parseOAuthBody(rawText: string): OAuthPayload | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed) as OAuthPayload;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as OAuthPayload;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function oauthFailureMessage(
  config: MpesaConfig,
  response: Response,
  rawText: string,
  data: OAuthPayload | null,
): string {
  if (data) {
    const apiMsg =
      data.error ?? data.errorMessage ?? data.error_description ?? "No access_token in response";
    return `${apiMsg} (HTTP ${response.status}, env=${config.env}). Verify MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET on Vercel match Daraja sandbox.`;
  }

  const preview = rawText.replace(/\s+/g, " ").trim().slice(0, 160);
  const looksHtml = /<!DOCTYPE|<html/i.test(rawText);
  if (looksHtml) {
    return `M-Pesa OAuth returned HTML instead of JSON (HTTP ${response.status}). Safaricom may be blocking the server IP, or the request URL is wrong.`;
  }

  return preview
    ? `M-Pesa OAuth returned non-JSON (HTTP ${response.status}): ${preview}`
    : `M-Pesa OAuth returned an empty response (HTTP ${response.status}). Check env vars are set on Vercel and redeploy.`;
}

async function fetchAccessToken(config: MpesaConfig): Promise<string> {
  const url = `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`;
  mpesaLog("oauth:request", {
    env: config.env,
    url,
    consumerKey: maskSecret(config.consumerKey),
    shortCode: config.shortCode,
    keyLength: config.consumerKey.length,
    secretLength: config.consumerSecret.length,
  });

  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`, "utf8").toString(
    "base64",
  );

  let response: Response;
  let rawText: string;

  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Basic ${credentials}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    rawText = await response.text();
  } catch (error) {
    mpesaError("oauth:network-error", error);
    throw new Error(
      `Could not reach M-Pesa OAuth (${config.baseUrl}). Network error from server — try again or check Safaricom status.`,
    );
  }

  const data = parseOAuthBody(rawText);
  const token = data?.access_token?.trim();

  mpesaLog("oauth:response", {
    status: response.status,
    ok: response.ok,
    contentType: response.headers.get("content-type"),
    bodyLength: rawText.length,
    hasToken: Boolean(token),
    tokenLength: token?.length ?? 0,
    parsed: Boolean(data),
    error: data?.error ?? data?.errorMessage ?? data?.error_description ?? null,
    bodyPreview: rawText.replace(/\s+/g, " ").trim().slice(0, 200),
  });

  if (!response.ok || !token) {
    throw new Error(oauthFailureMessage(config, response, rawText, data));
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
