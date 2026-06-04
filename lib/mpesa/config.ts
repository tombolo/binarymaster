export type MpesaEnvironment = "sandbox" | "production";

export type MpesaConfig = {
  env: MpesaEnvironment;
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  shortCode: string;
  passkey: string;
  callbackUrl: string;
  /** KES per 1 USD (e.g. 130 → 1300 KES ≈ $10) */
  kesPerUsd: number;
  /** True when sandbox used Safaricom shared test shortcode/passkey */
  usingSandboxDefaults: boolean;
};

const BASE_URLS: Record<MpesaEnvironment, string> = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
};

/** Official Daraja sandbox STK credentials (same for all sandbox apps). */
export const SANDBOX_DEFAULT_SHORTCODE = "174379";
export const SANDBOX_DEFAULT_PASSKEY =
  "bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919";

function resolveEnv(): MpesaEnvironment {
  return process.env.MPESA_ENV?.trim() === "production" ? "production" : "sandbox";
}

export function isMpesaConfigured(): boolean {
  const hasAuth = Boolean(
    process.env.MPESA_CONSUMER_KEY?.trim() && process.env.MPESA_CONSUMER_SECRET?.trim(),
  );
  const hasCallback = Boolean(process.env.MPESA_CALLBACK_URL?.trim());

  if (!hasAuth || !hasCallback) return false;

  if (resolveEnv() === "production") {
    return Boolean(process.env.MPESA_SHORTCODE?.trim() && process.env.MPESA_PASSKEY?.trim());
  }

  return true;
}

export function getMpesaConfig(): MpesaConfig {
  const consumerKey = process.env.MPESA_CONSUMER_KEY?.trim();
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET?.trim();
  const callbackUrl = process.env.MPESA_CALLBACK_URL?.trim();
  const env = resolveEnv();

  if (!consumerKey || !consumerSecret || !callbackUrl) {
    throw new Error(
      "M-Pesa is not configured. Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, and MPESA_CALLBACK_URL.",
    );
  }

  let shortCode = process.env.MPESA_SHORTCODE?.trim() ?? "";
  let passkey = process.env.MPESA_PASSKEY?.trim() ?? "";
  let usingSandboxDefaults = false;

  if (env === "sandbox") {
    if (!shortCode || !passkey) {
      shortCode = shortCode || SANDBOX_DEFAULT_SHORTCODE;
      passkey = passkey || SANDBOX_DEFAULT_PASSKEY;
      usingSandboxDefaults = true;
    }
  } else if (!shortCode || !passkey) {
    throw new Error(
      "Production M-Pesa requires MPESA_SHORTCODE and MPESA_PASSKEY from your Go Live app.",
    );
  }

  const kesPerUsd = Number(process.env.MPESA_KES_PER_USD ?? "130");
  if (!Number.isFinite(kesPerUsd) || kesPerUsd <= 0) {
    throw new Error("MPESA_KES_PER_USD must be a positive number");
  }

  return {
    env,
    baseUrl: BASE_URLS[env],
    consumerKey,
    consumerSecret,
    shortCode,
    passkey,
    callbackUrl,
    kesPerUsd,
    usingSandboxDefaults,
  };
}

export function kesToUsd(kes: number, kesPerUsd: number): number {
  return Math.round((kes / kesPerUsd) * 100) / 100;
}
