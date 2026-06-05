import { getMpesaConfig, type MpesaConfig } from "@/lib/mpesa/config";
import {
  credentialFingerprint,
  headersSnapshot,
  maskSecret,
  mpesaLog,
  mpesaError,
} from "@/lib/mpesa/logger";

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
    return `${apiMsg} (HTTP ${response.status}, env=${config.env}). Verify MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET match your Daraja ${config.env} app.`;
  }

  const preview = rawText.replace(/\s+/g, " ").trim().slice(0, 160);
  const looksHtml = /<!DOCTYPE|<html/i.test(rawText);
  if (looksHtml) {
    return `M-Pesa OAuth returned HTML instead of JSON (HTTP ${response.status}). Safaricom may be blocking the server IP, or the request URL is wrong.`;
  }

  if (response.status === 400 && !preview) {
    const urlHint =
      config.env === "production"
        ? "api.safaricom.co.ke (production)"
        : "sandbox.safaricom.co.ke (sandbox)";
    return (
      `M-Pesa OAuth rejected your credentials (HTTP 400, ${urlHint}). ` +
      `Wrong Consumer Key/Secret on Vercel, OR sandbox keys with MPESA_ENV=production. ` +
      `Set MPESA_ENV=sandbox for Daraja test keys, redeploy, then open /api/payments/mpesa/diagnose.`
    );
  }

  return preview
    ? `M-Pesa OAuth returned non-JSON (HTTP ${response.status}): ${preview}`
    : `M-Pesa OAuth returned an empty response (HTTP ${response.status}, env=${config.env}, url=${config.baseUrl}). Check Vercel env vars and redeploy.`;
}

async function fetchAccessToken(config: MpesaConfig, reqId?: string): Promise<string> {
  const url = `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`;
  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`, "utf8").toString(
    "base64",
  );

  mpesaLog(
    "oauth:request",
    {
      env: config.env,
      url,
      consumerKey: maskSecret(config.consumerKey),
      keyFingerprint: credentialFingerprint(config.consumerKey),
      secretFingerprint: credentialFingerprint(config.consumerSecret),
      shortCode: config.shortCode,
      usingSandboxDefaults: config.usingSandboxDefaults,
      keyLength: config.consumerKey.length,
      secretLength: config.consumerSecret.length,
      authHeaderLength: `Basic ${credentials}`.length,
      callbackHost: (() => {
        try {
          return new URL(config.callbackUrl).host;
        } catch {
          return "invalid-callback-url";
        }
      })(),
    },
    reqId,
  );

  let response: Response;
  let rawText: string;
  const fetchStarted = Date.now();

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
    mpesaError("oauth:network-error", error, { url, durationMs: Date.now() - fetchStarted }, reqId);
    throw new Error(
      `Could not reach M-Pesa OAuth (${config.baseUrl}). Network error from server — try again or check Safaricom status.`,
    );
  }

  const data = parseOAuthBody(rawText);
  const token = data?.access_token?.trim();

  mpesaLog(
    "oauth:response",
    {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      durationMs: Date.now() - fetchStarted,
      headers: headersSnapshot(response),
      contentType: response.headers.get("content-type"),
      bodyLength: rawText.length,
      hasToken: Boolean(token),
      tokenLength: token?.length ?? 0,
      tokenFingerprint: token ? credentialFingerprint(token) : null,
      parsed: Boolean(data),
      expiresIn: data?.expires_in ?? null,
      error: data?.error ?? data?.errorMessage ?? data?.error_description ?? null,
      bodyPreview: rawText.replace(/\s+/g, " ").trim().slice(0, 400),
      bodyHexPreview:
        rawText.length === 0
          ? null
          : Buffer.from(rawText.slice(0, 40), "utf8").toString("hex"),
    },
    reqId,
  );

  if (!response.ok || !token) {
    throw new Error(oauthFailureMessage(config, response, rawText, data));
  }

  return token;
}

export async function getMpesaAccessToken(options?: {
  forceRefresh?: boolean;
  reqId?: string;
}): Promise<string> {
  const config = getMpesaConfig();
  const key = cacheKeyFor(config);
  const now = Date.now();
  const reqId = options?.reqId;

  if (
    !options?.forceRefresh &&
    cache &&
    cache.cacheKey === key &&
    cache.expiresAt > now + 30_000
  ) {
    mpesaLog(
      "oauth:cache-hit",
      {
        cacheKey: key,
        expiresInSec: Math.round((cache.expiresAt - now) / 1000),
        tokenFingerprint: credentialFingerprint(cache.token),
      },
      reqId,
    );
    return cache.token;
  }

  mpesaLog(
    "oauth:cache-miss",
    { forceRefresh: Boolean(options?.forceRefresh), cacheKey: key },
    reqId,
  );
  const token = await fetchAccessToken(config, reqId);
  cache = { cacheKey: key, token, expiresAt: now + 3_300_000 };
  mpesaLog(
    "oauth:access-token-retrieved",
    {
      environment: config.env,
      baseUrl: config.baseUrl,
      tokenLength: token.length,
      tokenFingerprint: credentialFingerprint(token),
      expiresInSec: 3300,
      cached: true,
    },
    reqId,
  );
  return token;
}

export function isInvalidAccessTokenError(message: string): boolean {
  return /invalid access token/i.test(message);
}
