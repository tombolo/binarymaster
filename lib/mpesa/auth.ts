import { getMpesaConfig, type MpesaConfig } from "@/lib/mpesa/config";
import { maskSecret, mpesaLog, mpesaError } from "@/lib/mpesa/logger";

type TokenCache = {
  token: string;
  expiresAt: number;
};

let cache: TokenCache | null = null;

async function fetchAccessToken(config: MpesaConfig): Promise<string> {
  const url = `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`;
  mpesaLog("oauth:request", {
    env: config.env,
    url,
    consumerKey: maskSecret(config.consumerKey),
  });

  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString(
    "base64",
  );

  const response = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Basic ${credentials}` },
  });

  const rawText = await response.text();
  let data: { access_token?: string; error?: string; errorMessage?: string };
  try {
    data = JSON.parse(rawText) as typeof data;
  } catch {
    mpesaError("oauth:invalid-json", new Error("Non-JSON response"), {
      status: response.status,
      bodyPreview: rawText.slice(0, 300),
    });
    throw new Error("Invalid OAuth response from M-Pesa");
  }

  mpesaLog("oauth:response", {
    status: response.status,
    ok: response.ok,
    hasToken: Boolean(data.access_token),
    error: data.error ?? data.errorMessage ?? null,
  });

  if (!response.ok || !data.access_token) {
    throw new Error(data.error ?? data.errorMessage ?? "Failed to obtain M-Pesa access token");
  }

  return data.access_token;
}

export async function getMpesaAccessToken(): Promise<string> {
  const now = Date.now();
  if (cache && cache.expiresAt > now + 30_000) {
    mpesaLog("oauth:cache-hit", {
      expiresInSec: Math.round((cache.expiresAt - now) / 1000),
    });
    return cache.token;
  }

  mpesaLog("oauth:cache-miss");
  const config = getMpesaConfig();
  const token = await fetchAccessToken(config);
  cache = { token, expiresAt: now + 3_300_000 };
  mpesaLog("oauth:token-cached", { expiresInSec: 3300 });
  return token;
}
