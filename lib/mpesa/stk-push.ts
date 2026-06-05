import { getMpesaConfig, resolveStkShortCodes } from "@/lib/mpesa/config";
import { clearMpesaTokenCache, getMpesaAccessToken, isInvalidAccessTokenError } from "@/lib/mpesa/auth";
import { mpesaTimestamp } from "@/lib/mpesa/timestamp";
import {
  credentialFingerprint,
  headersSnapshot,
  maskPhone,
  maskSecret,
  mpesaLog,
  mpesaError,
} from "@/lib/mpesa/logger";

export type StkPushResult = {
  merchantRequestId: string;
  checkoutRequestId: string;
  customerMessage: string;
};

function encodePassword(shortCode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortCode}${passkey}${timestamp}`).toString("base64");
}

type StkResponseData = {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  CustomerMessage?: string;
  errorMessage?: string;
  errorCode?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
};

async function postStkPush(
  token: string,
  payload: Record<string, string | number>,
  baseUrl: string,
  reqId?: string,
): Promise<{ response: Response; data: StkResponseData; rawText: string; durationMs: number }> {
  const url = `${baseUrl}/mpesa/stkpush/v1/processrequest`;
  const started = Date.now();

  mpesaLog(
    "stk:http-post",
    {
      url,
      bearerTokenFingerprint: credentialFingerprint(token),
      payloadSummary: {
        BusinessShortCode: payload.BusinessShortCode,
        Amount: payload.Amount,
        PhoneNumber: maskPhone(String(payload.PhoneNumber)),
        PartyA: maskPhone(String(payload.PartyA)),
        PartyB: payload.PartyB,
        Timestamp: payload.Timestamp,
        CallBackURL: payload.CallBackURL,
        AccountReference: payload.AccountReference,
        TransactionDesc: payload.TransactionDesc,
        PasswordLength: String(payload.Password).length,
      },
    },
    reqId,
  );

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();
  const durationMs = Date.now() - started;
  let data: StkResponseData;
  try {
    data = JSON.parse(rawText) as StkResponseData;
  } catch {
    mpesaError(
      "stk:invalid-json",
      new Error("Non-JSON response"),
      {
        status: response.status,
        headers: headersSnapshot(response),
        bodyPreview: rawText.slice(0, 500),
        durationMs,
      },
      reqId,
    );
    throw new Error("Invalid STK push response from M-Pesa");
  }

  return { response, data, rawText, durationMs };
}

function stkFailureDetail(data: StkResponseData): string {
  return (
    data.errorMessage ??
    data.errorCode ??
    data.ResponseDescription ??
    data.CustomerMessage ??
    "STK push request failed"
  );
}

function merchantDoesNotExistHint(
  config: ReturnType<typeof getMpesaConfig>,
  detail: string,
): string {
  if (!/merchant does not exist/i.test(detail)) return detail;
  if (config.headOffice && config.transactionType === "CustomerBuyGoodsOnline") {
    return (
      `${detail} Your Daraja app is provisioned on till ${config.shortCode} — remove MPESA_HEAD_OFFICE on the server and redeploy.`
    );
  }
  return `${detail} Confirm Lipa na M-Pesa Online is enabled for till ${config.shortCode} on Daraja Go Live.`;
}

function logStkResponse(
  label: string,
  response: Response,
  data: StkResponseData,
  rawText: string,
  durationMs: number,
  reqId?: string,
) {
  mpesaLog(
    label,
    {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      durationMs,
      headers: headersSnapshot(response),
      responseCode: data.ResponseCode ?? null,
      responseDescription: data.ResponseDescription ?? null,
      merchantRequestId: data.MerchantRequestID ?? null,
      checkoutRequestId: data.CheckoutRequestID ?? null,
      customerMessage: data.CustomerMessage ?? null,
      errorCode: data.errorCode ?? null,
      errorMessage: data.errorMessage ?? null,
      rawPreview: rawText.slice(0, 500),
    },
    reqId,
  );
}

export async function initiateStkPush(
  input: {
    phone: string;
    amountKes: number;
    accountReference: string;
    transactionDesc: string;
  },
  reqId?: string,
): Promise<StkPushResult> {
  const config = getMpesaConfig();
  const { businessShortCode, partyB } = resolveStkShortCodes(config);
  mpesaLog(
    "stk:init",
    {
      env: config.env,
      baseUrl: config.baseUrl,
      shortCode: config.shortCode,
      headOffice: config.headOffice,
      businessShortCode,
      partyB,
      transactionType: config.transactionType,
      passkey: maskSecret(config.passkey),
      usingSandboxDefaults: config.usingSandboxDefaults,
      callbackUrl: config.callbackUrl,
      phone: maskPhone(input.phone),
      amountKes: input.amountKes,
      accountReference: input.accountReference,
    },
    reqId,
  );

  const timestamp = mpesaTimestamp();
  const payload = {
    BusinessShortCode: businessShortCode,
    Password: encodePassword(businessShortCode, config.passkey, timestamp),
    Timestamp: timestamp,
    TransactionType: config.transactionType,
    Amount: Math.round(input.amountKes),
    PartyA: input.phone,
    PartyB: partyB,
    PhoneNumber: input.phone,
    CallBackURL: config.callbackUrl,
    AccountReference: input.accountReference.slice(0, 12),
    TransactionDesc: input.transactionDesc.slice(0, 13),
  };

  mpesaLog(
    "stk:request",
    {
      timestamp,
      amount: payload.Amount,
      phone: maskPhone(input.phone),
      partyB: payload.PartyB,
      callbackUrl: payload.CallBackURL,
      passwordPreview: maskSecret(String(payload.Password).slice(0, 16)),
    },
    reqId,
  );

  let token = await getMpesaAccessToken({ reqId });
  let { response, data, rawText, durationMs } = await postStkPush(token, payload, config.baseUrl, reqId);
  logStkResponse("stk:response", response, data, rawText, durationMs, reqId);

  let detail = stkFailureDetail(data);
  if (
    (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) &&
    isInvalidAccessTokenError(detail)
  ) {
    mpesaLog("stk:retry-after-token-refresh", {}, reqId);
    clearMpesaTokenCache();
    token = await getMpesaAccessToken({ forceRefresh: true, reqId });
    ({ response, data, rawText, durationMs } = await postStkPush(token, payload, config.baseUrl, reqId));
    logStkResponse("stk:response-retry", response, data, rawText, durationMs, reqId);
    detail = stkFailureDetail(data);
  }

  if (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) {
    if (isInvalidAccessTokenError(detail)) {
      throw new Error(
        `${detail}. Your consumer key/secret, shortcode, passkey, and MPESA_ENV must all come from the same Daraja app (Test Credentials for sandbox, Go Live for production).`,
      );
    }
    throw new Error(merchantDoesNotExistHint(config, detail));
  }

  return {
    merchantRequestId: data.MerchantRequestID,
    checkoutRequestId: data.CheckoutRequestID,
    customerMessage: data.CustomerMessage ?? "STK push sent. Check your phone.",
  };
}
