import { getMpesaConfig } from "@/lib/mpesa/config";
import { clearMpesaTokenCache, getMpesaAccessToken, isInvalidAccessTokenError } from "@/lib/mpesa/auth";
import { mpesaTimestamp } from "@/lib/mpesa/timestamp";
import { maskPhone, mpesaLog, mpesaError } from "@/lib/mpesa/logger";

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
): Promise<{ response: Response; data: StkResponseData; rawText: string }> {
  const url = `${baseUrl}/mpesa/stkpush/v1/processrequest`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();
  let data: StkResponseData;
  try {
    data = JSON.parse(rawText) as StkResponseData;
  } catch {
    mpesaError("stk:invalid-json", new Error("Non-JSON response"), {
      status: response.status,
      bodyPreview: rawText.slice(0, 500),
    });
    throw new Error("Invalid STK push response from M-Pesa");
  }

  return { response, data, rawText };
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

function logStkResponse(
  label: string,
  response: Response,
  data: StkResponseData,
  rawText: string,
) {
  mpesaLog(label, {
    status: response.status,
    ok: response.ok,
    responseCode: data.ResponseCode ?? null,
    responseDescription: data.ResponseDescription ?? null,
    merchantRequestId: data.MerchantRequestID ?? null,
    checkoutRequestId: data.CheckoutRequestID ?? null,
    customerMessage: data.CustomerMessage ?? null,
    errorCode: data.errorCode ?? null,
    errorMessage: data.errorMessage ?? null,
    rawPreview: rawText.slice(0, 500),
  });
}

export async function initiateStkPush(input: {
  phone: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
}): Promise<StkPushResult> {
  const config = getMpesaConfig();
  mpesaLog("stk:init", {
    env: config.env,
    baseUrl: config.baseUrl,
    shortCode: config.shortCode,
    usingSandboxDefaults: config.usingSandboxDefaults,
    callbackUrl: config.callbackUrl,
    phone: maskPhone(input.phone),
    amountKes: input.amountKes,
    accountReference: input.accountReference,
  });

  const timestamp = mpesaTimestamp();
  const payload = {
    BusinessShortCode: config.shortCode,
    Password: encodePassword(config.shortCode, config.passkey, timestamp),
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: Math.round(input.amountKes),
    PartyA: input.phone,
    PartyB: config.shortCode,
    PhoneNumber: input.phone,
    CallBackURL: config.callbackUrl,
    AccountReference: input.accountReference.slice(0, 12),
    TransactionDesc: input.transactionDesc.slice(0, 13),
  };

  mpesaLog("stk:request", {
    timestamp,
    amount: payload.Amount,
    phone: maskPhone(input.phone),
    partyB: payload.PartyB,
    callbackUrl: payload.CallBackURL,
  });

  let token = await getMpesaAccessToken();
  let { response, data, rawText } = await postStkPush(token, payload, config.baseUrl);
  logStkResponse("stk:response", response, data, rawText);

  let detail = stkFailureDetail(data);
  if (
    (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) &&
    isInvalidAccessTokenError(detail)
  ) {
    mpesaLog("stk:retry-after-token-refresh");
    clearMpesaTokenCache();
    token = await getMpesaAccessToken({ forceRefresh: true });
    ({ response, data, rawText } = await postStkPush(token, payload, config.baseUrl));
    logStkResponse("stk:response-retry", response, data, rawText);
    detail = stkFailureDetail(data);
  }

  if (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) {
    if (isInvalidAccessTokenError(detail)) {
      throw new Error(
        `${detail}. Your consumer key/secret, shortcode, passkey, and MPESA_ENV must all come from the same Daraja app (Test Credentials for sandbox, Go Live for production).`,
      );
    }
    throw new Error(detail);
  }

  return {
    merchantRequestId: data.MerchantRequestID,
    checkoutRequestId: data.CheckoutRequestID,
    customerMessage: data.CustomerMessage ?? "STK push sent. Check your phone.",
  };
}
