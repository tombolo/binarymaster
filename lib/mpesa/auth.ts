import { getMpesaConfig, type MpesaConfig } from "@/lib/mpesa/config";

type TokenCache = {
  token: string;
  expiresAt: number;
};

let cache: TokenCache | null = null;

async function fetchAccessToken(config: MpesaConfig): Promise<string> {
  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString(
    "base64",
  );

  const response = await fetch(
    `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    {
      method: "GET",
      headers: { Authorization: `Basic ${credentials}` },
    },
  );

  const data = (await response.json()) as { access_token?: string; error?: string };

  if (!response.ok || !data.access_token) {
    throw new Error(data.error ?? "Failed to obtain M-Pesa access token");
  }

  return data.access_token;
}

export async function getMpesaAccessToken(): Promise<string> {
  const now = Date.now();
  if (cache && cache.expiresAt > now + 30_000) {
    return cache.token;
  }

  const config = getMpesaConfig();
  const token = await fetchAccessToken(config);
  cache = { token, expiresAt: now + 3_300_000 };
  return token;
}
