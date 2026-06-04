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
};

const BASE_URLS: Record<MpesaEnvironment, string> = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
};

export function isMpesaConfigured(): boolean {
  return Boolean(
    process.env.MPESA_CONSUMER_KEY?.trim() &&
      process.env.MPESA_CONSUMER_SECRET?.trim() &&
      process.env.MPESA_SHORTCODE?.trim() &&
      process.env.MPESA_PASSKEY?.trim() &&
      process.env.MPESA_CALLBACK_URL?.trim(),
  );
}

export function getMpesaConfig(): MpesaConfig {
  const consumerKey = process.env.MPESA_CONSUMER_KEY?.trim();
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET?.trim();
  const shortCode = process.env.MPESA_SHORTCODE?.trim();
  const passkey = process.env.MPESA_PASSKEY?.trim();
  const callbackUrl = process.env.MPESA_CALLBACK_URL?.trim();

  if (!consumerKey || !consumerSecret || !shortCode || !passkey || !callbackUrl) {
    throw new Error(
      "M-Pesa is not configured. Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY, and MPESA_CALLBACK_URL in .env.local",
    );
  }

  const env: MpesaEnvironment =
    process.env.MPESA_ENV?.trim() === "production" ? "production" : "sandbox";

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
  };
}

export function kesToUsd(kes: number, kesPerUsd: number): number {
  return Math.round((kes / kesPerUsd) * 100) / 100;
}
