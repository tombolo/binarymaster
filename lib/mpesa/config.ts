import { sanitizeEnvValue } from "@/lib/mpesa/env-sanitize";

export type MpesaEnvironment = "sandbox" | "production";

/** STK transaction type — must match paybill vs till/buygoods. */
export type MpesaTransactionType = "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";

export type MpesaConfig = {
  env: MpesaEnvironment;
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  /** Daraja Go Live shortcode (used for STK password) */
  shortCode: string;
  /** Store/head-office number linked to the till (6385148) */
  storeNumber: string | null;
  /** Till number that receives Buy Goods payments (6433860) */
  tillNumber: string;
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

  const storeNumber =
    readEnv("MPESA_STORE_NUMBER") || readEnv("MPESA_HEAD_OFFICE") || null;
  const tillNumber = readEnv("MPESA_TILL_NUMBER") || shortCode;

  return {
    env,
    baseUrl: BASE_URLS[env],
    consumerKey,
    consumerSecret,
    shortCode,
    storeNumber,
    tillNumber,
    passkey,
    callbackUrl,
    transactionType: resolveTransactionType(),
    kesPerUsd,
    usingSandboxDefaults,
  };
}

/** STK BusinessShortCode + PartyB for Lipa na M-Pesa Buy Goods agent tills.
 *  Safaricom expects BusinessShortCode = store/head office, PartyB = till.
 *  Daraja Go Live must be on the store number (passkey matches MPESA_SHORTCODE). */
export function resolveStkShortCodes(config: MpesaConfig): {
  businessShortCode: string;
  partyB: string;
  passwordShortCode: string;
  mode: "paybill" | "standalone-till" | "store-go-live" | "till-go-live-needs-store";
} {
  if (config.transactionType !== "CustomerBuyGoodsOnline") {
    return {
      businessShortCode: config.shortCode,
      partyB: config.shortCode,
      passwordShortCode: config.shortCode,
      mode: "paybill",
    };
  }

  const storeNumber = config.storeNumber;
  const tillNumber = config.tillNumber;

  if (!storeNumber || storeNumber === tillNumber) {
    return {
      businessShortCode: config.shortCode,
      partyB: config.shortCode,
      passwordShortCode: config.shortCode,
      mode: "standalone-till",
    };
  }

  if (config.shortCode === storeNumber) {
    return {
      businessShortCode: storeNumber,
      partyB: tillNumber,
      passwordShortCode: storeNumber,
      mode: "store-go-live",
    };
  }

  return {
    businessShortCode: config.shortCode,
    partyB: tillNumber,
    passwordShortCode: config.shortCode,
    mode: "till-go-live-needs-store",
  };
}

export function buildStkDebugSummary(config: MpesaConfig) {
  const stk = resolveStkShortCodes(config);
  return {
    env: config.env,
    transactionType: config.transactionType,
    darajaShortCode: config.shortCode,
    storeNumber: config.storeNumber,
    tillNumber: config.tillNumber,
    businessShortCode: stk.businessShortCode,
    partyB: stk.partyB,
    mode: stk.mode,
    hint:
      stk.mode === "till-go-live-needs-store"
        ? "Daraja Go Live is on the till but Safaricom expects store Go Live. Re-apply on Daraja with store shortcode, get a new passkey, set MPESA_SHORTCODE to the store number."
        : stk.mode === "store-go-live"
          ? "Store Go Live mode: MPESA_PASSKEY must be the passkey Safaricom emailed for store " +
            config.shortCode +
            ", not the till passkey."
          : stk.mode === "standalone-till" && config.transactionType === "CustomerBuyGoodsOnline"
            ? "Set MPESA_STORE_NUMBER and MPESA_TILL_NUMBER if this till sits under a store/head office."
            : null,
  };
}

export function resolveKesPerUsd(): number {
  try {
    if (isMpesaConfigured()) return getMpesaConfig().kesPerUsd;
  } catch {
    /* fall through */
  }
  return 130;
}

export function kesToUsd(kes: number, kesPerUsd: number): number {
  const rate = Number.isFinite(kesPerUsd) && kesPerUsd > 0 ? kesPerUsd : 130;
  const usd = Math.round((kes / rate) * 100) / 100;
  if (usd <= 0 && kes > 0) return 0.01;
  return usd;
}

export function usdToKes(usd: number, kesPerUsd: number): number {
  return Math.round(usd * kesPerUsd);
}

/** Sandbox B2C shortcode from Daraja test credentials. */
export const SANDBOX_B2C_SHORTCODE = "600997";
export const SANDBOX_B2C_INITIATOR = "testapi";

export type MpesaB2cConfig = {
  initiatorName: string;
  securityCredential: string;
  shortCode: string;
  resultUrl: string;
  queueTimeoutUrl: string;
  commandId: "BusinessPayment";
};

export function isMpesaB2cConfigured(): boolean {
  if (!isMpesaConfigured()) return false;
  const credential = readEnv("MPESA_B2C_SECURITY_CREDENTIAL");
  if (!credential) return false;
  if (resolveEnv() === "sandbox") return true;
  return Boolean(readEnv("MPESA_B2C_INITIATOR_NAME"));
}

export function getMpesaB2cConfig(): MpesaB2cConfig {
  const base = getMpesaConfig();
  const securityCredential = readEnv("MPESA_B2C_SECURITY_CREDENTIAL");
  const initiatorName =
    readEnv("MPESA_B2C_INITIATOR_NAME") ||
    (base.env === "sandbox" ? SANDBOX_B2C_INITIATOR : "");

  if (!securityCredential || !initiatorName) {
    throw new Error(
      "M-Pesa B2C payouts are not configured. Set MPESA_B2C_INITIATOR_NAME and MPESA_B2C_SECURITY_CREDENTIAL.",
    );
  }

  const shortCode =
    readEnv("MPESA_B2C_SHORTCODE") ||
    (base.env === "sandbox" ? SANDBOX_B2C_SHORTCODE : base.shortCode);

  const callbackRoot = base.callbackUrl.replace(/\/callback\/?$/, "");
  const resultUrl = readEnv("MPESA_B2C_RESULT_URL") || `${callbackRoot}/b2c/result`;
  const queueTimeoutUrl =
    readEnv("MPESA_B2C_TIMEOUT_URL") || `${callbackRoot}/b2c/timeout`;

  // Safaricom does not follow HTTP redirects. Apex → www 308 breaks ResultURL delivery.
  try {
    const host = new URL(resultUrl).hostname.toLowerCase();
    const isApexCustomDomain =
      !host.startsWith("www.") &&
      !host.endsWith(".vercel.app") &&
      !host.startsWith("localhost") &&
      host.includes(".");
    if (isApexCustomDomain) {
      console.warn(
        `[mpesa] MPESA callback/ResultURL uses apex host ${host} which may 308-redirect to www. ` +
          `Use https://www.${host}/... (this site's canonical host) or Safaricom will never deliver B2C results.`,
        { resultUrl, queueTimeoutUrl },
      );
    }
  } catch {
    /* ignore invalid URL */
  }

  return {
    initiatorName,
    securityCredential,
    shortCode,
    resultUrl,
    queueTimeoutUrl,
    commandId: "BusinessPayment",
  };
}
