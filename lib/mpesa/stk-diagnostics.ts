import {
  type MpesaConfig,
  resolveStkShortCodes,
  SANDBOX_DEFAULT_PASSKEY,
  SANDBOX_DEFAULT_SHORTCODE,
} from "@/lib/mpesa/config";
import { maskPhone, maskSecret } from "@/lib/mpesa/logger";

export type ConfigCheckStatus = "ok" | "warn" | "fail";

export type ConfigCheck = {
  id: string;
  status: ConfigCheckStatus;
  message: string;
  /** Env var or setting most likely wrong */
  likelyMisconfiguration?: string;
};

export type StkErrorCategory =
  | "merchant_does_not_exist"
  | "invalid_access_token"
  | "invalid_business_shortcode"
  | "invalid_party_a"
  | "bad_request"
  | "agent_store_mismatch"
  | "unknown";

export type StkErrorDiagnosis = {
  category: StkErrorCategory;
  errorCode: string | null;
  errorMessage: string;
  httpStatus: number | null;
  likelyMisconfiguration: string;
  suggestedFix: string;
};

export type StkPreflightReport = {
  environment: MpesaConfig["env"];
  baseUrl: string;
  callbackUrl: string;
  transactionType: MpesaConfig["transactionType"];
  darajaShortCode: string;
  storeNumber: string | null;
  tillNumber: string;
  businessShortCode: string;
  partyB: string;
  passwordShortCode: string;
  stkMode: ReturnType<typeof resolveStkShortCodes>["mode"];
  phone: {
    value: string;
    masked: string;
    formatOk: boolean;
  };
  passkey: {
    masked: string;
    darajaShortCodeOwner: string;
  };
  configurationChecks: ConfigCheck[];
  safePayload: Record<string, string | number>;
};

/** Payload sent to Daraja with secrets removed. */
export function buildSafeStkPayload(
  payload: Record<string, string | number>,
  passwordShortCode: string,
): Record<string, string | number> {
  return {
    BusinessShortCode: payload.BusinessShortCode,
    Password: `[REDACTED — base64(${passwordShortCode}+passkey+timestamp)]`,
    PasswordLength: String(payload.Password).length,
    Timestamp: payload.Timestamp,
    TransactionType: payload.TransactionType,
    Amount: payload.Amount,
    PartyA: maskPhone(String(payload.PartyA)),
    PartyB: payload.PartyB,
    PhoneNumber: maskPhone(String(payload.PhoneNumber)),
    CallBackURL: payload.CallBackURL,
    AccountReference: payload.AccountReference,
    TransactionDesc: payload.TransactionDesc,
    passwordShortCode,
  };
}

export function verifyStkConfiguration(config: MpesaConfig, phone: string): ConfigCheck[] {
  const stk = resolveStkShortCodes(config);
  const checks: ConfigCheck[] = [];

  const passkeyMatchesDarajaShortcode =
    stk.passwordShortCode === config.shortCode;
  checks.push({
    id: "passkey-daraja-shortcode",
    status: passkeyMatchesDarajaShortcode ? "ok" : "fail",
    message: passkeyMatchesDarajaShortcode
      ? `Passkey is encoded with MPESA_SHORTCODE ${config.shortCode} (Daraja Go Live owner).`
      : `Passkey encodes shortcode ${stk.passwordShortCode} but MPESA_SHORTCODE is ${config.shortCode}.`,
    likelyMisconfiguration: passkeyMatchesDarajaShortcode
      ? undefined
      : "MPESA_PASSKEY or MPESA_SHORTCODE",
  });

  const bcMatchesPasswordShortcode = stk.businessShortCode === stk.passwordShortCode;
  checks.push({
    id: "business-shortcode-password",
    status: bcMatchesPasswordShortcode ? "ok" : "warn",
    message: bcMatchesPasswordShortcode
      ? `BusinessShortCode ${stk.businessShortCode} matches the passkey shortcode.`
      : `BusinessShortCode ${stk.businessShortCode} differs from passkey shortcode ${stk.passwordShortCode}.`,
    likelyMisconfiguration: bcMatchesPasswordShortcode ? undefined : "MPESA_SHORTCODE / store-till mapping",
  });

  if (config.transactionType === "CustomerBuyGoodsOnline") {
    if (config.storeNumber && config.storeNumber !== config.tillNumber) {
      if (stk.mode === "till-go-live-needs-store") {
        checks.push({
          id: "store-till-provisioning",
          status: "fail",
          message:
            `Agent till detected (store ${config.storeNumber}, till ${config.tillNumber}) but Daraja Go Live is on ${config.shortCode}. Safaricom expects store Go Live for STK to complete.`,
          likelyMisconfiguration: "MPESA_SHORTCODE (needs store Go Live + new passkey)",
        });
      } else if (stk.mode === "store-go-live") {
        checks.push({
          id: "store-till-provisioning",
          status: "ok",
          message: `Store Go Live mode: BusinessShortCode=${stk.businessShortCode}, PartyB=${stk.partyB}.`,
        });
      }
    } else {
      checks.push({
        id: "buygoods-standalone",
        status: "ok",
        message: "CustomerBuyGoodsOnline with a single till/paybill shortcode.",
      });
    }
  } else {
    checks.push({
      id: "paybill-transaction-type",
      status: "ok",
      message: "CustomerPayBillOnline — use for Paybill numbers, not Buy Goods tills.",
    });
    if (config.storeNumber && config.storeNumber !== config.tillNumber) {
      checks.push({
        id: "paybill-with-store-till",
        status: "warn",
        message:
          "Store/till numbers are set but TransactionType is Paybill. Tills usually need CustomerBuyGoodsOnline.",
        likelyMisconfiguration: "MPESA_TRANSACTION_TYPE",
      });
    }
  }

  const phoneOk = /^254\d{9}$/.test(phone);
  checks.push({
    id: "phone-format",
    status: phoneOk ? "ok" : "fail",
    message: phoneOk
      ? "Phone is 254XXXXXXXXX format."
      : `Phone ${maskPhone(phone)} is not valid 254XXXXXXXXX format.`,
    likelyMisconfiguration: phoneOk ? undefined : "Customer phone input",
  });

  if (config.env === "production") {
    if (config.usingSandboxDefaults) {
      checks.push({
        id: "sandbox-defaults-on-production",
        status: "fail",
        message: "Production MPESA_ENV is using Safaricom sandbox default shortcode/passkey.",
        likelyMisconfiguration: "MPESA_ENV + MPESA_SHORTCODE + MPESA_PASSKEY",
      });
    }
    if (config.shortCode === SANDBOX_DEFAULT_SHORTCODE) {
      checks.push({
        id: "sandbox-shortcode-on-production",
        status: "fail",
        message: "Production cannot use sandbox shortcode 174379.",
        likelyMisconfiguration: "MPESA_SHORTCODE",
      });
    }
    if (config.passkey === SANDBOX_DEFAULT_PASSKEY) {
      checks.push({
        id: "sandbox-passkey-on-production",
        status: "fail",
        message: "Production cannot use the shared sandbox passkey.",
        likelyMisconfiguration: "MPESA_PASSKEY",
      });
    }
  }

  try {
    const callback = new URL(config.callbackUrl);
    const httpsOk = config.env !== "production" || callback.protocol === "https:";
    checks.push({
      id: "callback-url",
      status: httpsOk ? "ok" : "fail",
      message: httpsOk
        ? `Callback URL ${config.callbackUrl}`
        : `Production callback must be HTTPS; got ${callback.protocol}//${callback.host}`,
      likelyMisconfiguration: httpsOk ? undefined : "MPESA_CALLBACK_URL",
    });
  } catch {
    checks.push({
      id: "callback-url",
      status: "fail",
      message: `Invalid MPESA_CALLBACK_URL: ${config.callbackUrl || "(empty)"}`,
      likelyMisconfiguration: "MPESA_CALLBACK_URL",
    });
  }

  return checks;
}

export function buildStkPreflightReport(
  config: MpesaConfig,
  phone: string,
  payload: Record<string, string | number>,
  passwordShortCode: string,
): StkPreflightReport {
  const stk = resolveStkShortCodes(config);
  return {
    environment: config.env,
    baseUrl: config.baseUrl,
    callbackUrl: config.callbackUrl,
    transactionType: config.transactionType,
    darajaShortCode: config.shortCode,
    storeNumber: config.storeNumber,
    tillNumber: config.tillNumber,
    businessShortCode: stk.businessShortCode,
    partyB: stk.partyB,
    passwordShortCode,
    stkMode: stk.mode,
    phone: {
      value: phone,
      masked: maskPhone(phone),
      formatOk: /^254\d{9}$/.test(phone),
    },
    passkey: {
      masked: maskSecret(config.passkey),
      darajaShortCodeOwner: config.shortCode,
    },
    configurationChecks: verifyStkConfiguration(config, phone),
    safePayload: buildSafeStkPayload(payload, passwordShortCode),
  };
}

export function diagnoseStkApiError(input: {
  detail: string;
  errorCode?: string | null;
  httpStatus?: number | null;
  config: MpesaConfig;
}): StkErrorDiagnosis {
  const { detail, errorCode = null, httpStatus = null, config } = input;
  const lower = detail.toLowerCase();
  const stk = resolveStkShortCodes(config);

  if (/invalid access token/i.test(lower)) {
    return {
      category: "invalid_access_token",
      errorCode,
      errorMessage: detail,
      httpStatus,
      likelyMisconfiguration: "MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, or MPESA_ENV",
      suggestedFix:
        "Consumer key/secret must match MPESA_ENV (sandbox keys → MPESA_ENV=sandbox; production Go Live keys → MPESA_ENV=production). Redeploy after fixing.",
    };
  }

  if (/merchant does not exist/i.test(lower)) {
    const fix =
      stk.mode === "store-go-live"
        ? `MPESA_SHORTCODE is ${config.shortCode} (store) but MPESA_PASSKEY may still be from till Go Live. Use the passkey Safaricom emailed for store ${config.shortCode}, or revert MPESA_SHORTCODE to till ${config.tillNumber} until store Go Live is approved.`
        : `MPESA_SHORTCODE (${config.shortCode}) is not provisioned for Lipa na M-Pesa Online on Daraja, or MPESA_PASSKEY belongs to a different shortcode. Confirm Go Live on Daraja matches MPESA_SHORTCODE.`;
    return {
      category: "merchant_does_not_exist",
      errorCode,
      errorMessage: detail,
      httpStatus,
      likelyMisconfiguration: "MPESA_SHORTCODE + MPESA_PASSKEY (Daraja Go Live pairing)",
      suggestedFix: fix,
    };
  }

  if (/invalid businessshortcode|invalid business shortcode/i.test(lower) || errorCode === "400.002.02") {
    return {
      category: "invalid_business_shortcode",
      errorCode,
      errorMessage: detail,
      httpStatus,
      likelyMisconfiguration: "MPESA_SHORTCODE / BusinessShortCode in STK payload",
      suggestedFix:
        `BusinessShortCode sent was ${stk.businessShortCode}. It must match the shortcode that owns the passkey (${stk.passwordShortCode}) and your Daraja Go Live app.`,
    };
  }

  if (/invalid partya|invalid party a|invalid msisdn/i.test(lower)) {
    return {
      category: "invalid_party_a",
      errorCode,
      errorMessage: detail,
      httpStatus,
      likelyMisconfiguration: "Customer phone number",
      suggestedFix: "Use a Safaricom number in 2547XXXXXXXX format (no + prefix). Sandbox only accepts 254708374149.",
    };
  }

  if (
    lower.includes("agent number and store number") ||
    errorCode === "2002" ||
    /2002/.test(String(errorCode ?? ""))
  ) {
    return {
      category: "agent_store_mismatch",
      errorCode: errorCode ?? "2002",
      errorMessage: detail,
      httpStatus,
      likelyMisconfiguration: "MPESA_SHORTCODE, MPESA_STORE_NUMBER, MPESA_TILL_NUMBER",
      suggestedFix:
        stk.mode === "till-go-live-needs-store"
          ? `Daraja Go Live is on till ${config.shortCode} but store ${config.storeNumber} and till ${config.tillNumber} require store Go Live. Re-apply on Daraja with store shortcode, get a new passkey, set MPESA_SHORTCODE to the store.`
          : `Verify MPESA_STORE_NUMBER (${config.storeNumber ?? "unset"}) and MPESA_TILL_NUMBER (${config.tillNumber}) match your Safaricom agent/store pairing.`,
    };
  }

  if (/bad request/i.test(lower) || (httpStatus !== null && httpStatus >= 400 && httpStatus < 500)) {
    return {
      category: "bad_request",
      errorCode,
      errorMessage: detail,
      httpStatus,
      likelyMisconfiguration: "Multiple — inspect full M-Pesa response body in logs",
      suggestedFix:
        "Check TransactionType matches number type (CustomerBuyGoodsOnline for till, CustomerPayBillOnline for paybill), callback URL is valid HTTPS, and all shortcodes are numeric strings.",
    };
  }

  return {
    category: "unknown",
    errorCode,
    errorMessage: detail,
    httpStatus,
    likelyMisconfiguration: "Unknown — see [mpesa] logs for full response body",
    suggestedFix: detail,
  };
}

export function summarizeConfigurationChecks(checks: ConfigCheck[]): {
  ok: number;
  warn: number;
  fail: number;
  failures: ConfigCheck[];
  warnings: ConfigCheck[];
} {
  const failures = checks.filter((c) => c.status === "fail");
  const warnings = checks.filter((c) => c.status === "warn");
  return {
    ok: checks.filter((c) => c.status === "ok").length,
    warn: warnings.length,
    fail: failures.length,
    failures,
    warnings,
  };
}
