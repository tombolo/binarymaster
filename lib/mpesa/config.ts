import { sanitizeEnvValue } from "@/lib/mpesa/env-sanitize";

export type MpesaEnvironment = "sandbox" | "production";

/** STK transaction type — must match paybill vs till/buygoods. */
export type MpesaTransactionType = "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";

export type MpesaConfig = {
  env: MpesaEnvironment;
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  /** Till/store number (PartyB for Buy Goods) or paybill number */
  shortCode: string;
  /** Head office shortcode (BusinessShortCode for Buy Goods when set) */
  headOffice: string | null;
  passkey: string;
  callbackUrl: string;
  transactionType: MpesaTransactionType;
  /** KES per 1 USD (e.g. 130 → 1300 KES ≈ $10) */
  kesPerUsd: number;
  /** True when sandbox used Safaricom shared test shortcode/passkey */
  usingSandboxDefaults: boolean;
};

function resolveTransactionType(): MpesaTransactionType {
  const raw = readEnv("MPESA_TRANSACTION_TYPE").toLowerCase();
  if (
    raw === "customerbuygoodsonline" ||
    raw === "till" ||
    raw === "buygoods"
  ) {
    return "CustomerBuyGoodsOnline";
  }
  return "CustomerPayBillOnline";
}

const BASE_URLS: Record<MpesaEnvironment, string> = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
};

/** Trim env values; strip accidental quotes and invisible characters. */
export function readEnv(name: string): string {
  let value = sanitizeEnvValue(process.env[name] ?? "");
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = sanitizeEnvValue(value.slice(1, -1));
  }
  return value;
}

/** Official Daraja sandbox STK credentials (same for all sandbox apps). */
export const SANDBOX_DEFAULT_SHORTCODE = "174379";
export const SANDBOX_DEFAULT_PASSKEY =
  "bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919";

function resolveEnv(): MpesaEnvironment {
  const raw = readEnv("MPESA_ENV").toLowerCase();
  return raw === "production" ? "production" : "sandbox";
}

export function getMpesaEnv(): MpesaEnvironment {
  return resolveEnv();
}

function assertProductionCredentials(
  consumerKey: string,
  consumerSecret: string,
  shortCode: string,
  passkey: string,
): void {
  if (shortCode === SANDBOX_DEFAULT_SHORTCODE) {
    throw new Error(
      "Production cannot use sandbox shortcode 174379. Set MPESA_SHORTCODE to your live paybill/till.",
    );
  }
  if (passkey === SANDBOX_DEFAULT_PASSKEY) {
    throw new Error(
      "Production cannot use the sandbox passkey. Set MPESA_PASSKEY to your Go Live passkey from Safaricom/Daraja.",
    );
  }
}

export function isMpesaConfigured(): boolean {
  const hasAuth = Boolean(readEnv("MPESA_CONSUMER_KEY") && readEnv("MPESA_CONSUMER_SECRET"));
  const hasCallback = Boolean(readEnv("MPESA_CALLBACK_URL"));

  if (!hasAuth || !hasCallback) return false;

  if (resolveEnv() === "production") {
    return Boolean(readEnv("MPESA_SHORTCODE") && readEnv("MPESA_PASSKEY"));
  }

  return true;
}

export function getMpesaConfig(): MpesaConfig {
  const consumerKey = readEnv("MPESA_CONSUMER_KEY");
  const consumerSecret = readEnv("MPESA_CONSUMER_SECRET");
  const callbackUrl = readEnv("MPESA_CALLBACK_URL");
  const env = resolveEnv();

  if (!consumerKey || !consumerSecret || !callbackUrl) {
    throw new Error(
      "M-Pesa is not configured. Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, and MPESA_CALLBACK_URL.",
    );
  }

  let shortCode = readEnv("MPESA_SHORTCODE");
  let passkey = readEnv("MPESA_PASSKEY");
  let usingSandboxDefaults = false;

  if (env === "sandbox") {
    if (!shortCode || !passkey) {
      shortCode = shortCode || SANDBOX_DEFAULT_SHORTCODE;
      passkey = passkey || SANDBOX_DEFAULT_PASSKEY;
      usingSandboxDefaults = true;
    }
  } else {
    if (!shortCode || !passkey) {
      throw new Error(
        "Production M-Pesa requires MPESA_SHORTCODE and MPESA_PASSKEY from your Go Live app.",
      );
    }
    assertProductionCredentials(consumerKey, consumerSecret, shortCode, passkey);
  }

  const kesPerUsd = Number(readEnv("MPESA_KES_PER_USD") || "130");
  if (!Number.isFinite(kesPerUsd) || kesPerUsd <= 0) {
    throw new Error("MPESA_KES_PER_USD must be a positive number");
  }

  const headOffice = readEnv("MPESA_HEAD_OFFICE") || null;

  return {
    env,
    baseUrl: BASE_URLS[env],
    consumerKey,
    consumerSecret,
    shortCode,
    headOffice,
    passkey,
    callbackUrl,
    transactionType: resolveTransactionType(),
    kesPerUsd,
    usingSandboxDefaults,
  };
}

/** STK BusinessShortCode + PartyB for Lipa na M-Pesa.
 *  Till accounts with a separate store/head office (common agent setup):
 *    - BusinessShortCode + password = till (MPESA_SHORTCODE, matches Daraja Go Live)
 *    - PartyB = store/head office (MPESA_HEAD_OFFICE) — fixes callback 2002 agent/store mismatch
 *  Standalone till (no head office): till for both fields. */
export function resolveStkShortCodes(config: MpesaConfig): {
  businessShortCode: string;
  partyB: string;
  passwordShortCode: string;
} {
  if (config.transactionType === "CustomerBuyGoodsOnline" && config.headOffice) {
    return {
      businessShortCode: config.shortCode,
      partyB: config.headOffice,
      passwordShortCode: config.shortCode,
    };
  }

  return {
    businessShortCode: config.shortCode,
    partyB: config.shortCode,
    passwordShortCode: config.shortCode,
  };
}

export function kesToUsd(kes: number, kesPerUsd: number): number {
  return Math.round((kes / kesPerUsd) * 100) / 100;
}
