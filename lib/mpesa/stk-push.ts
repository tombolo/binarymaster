import { getMpesaConfig } from "@/lib/mpesa/config";
import { getMpesaAccessToken } from "@/lib/mpesa/auth";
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
    callbackUrl: config.callbackUrl,
    phone: maskPhone(input.phone),
    amountKes: input.amountKes,
    accountReference: input.accountReference,
  });

  const token = await getMpesaAccessToken();
  const timestamp = mpesaTimestamp();
  const password = encodePassword(config.shortCode, config.passkey, timestamp);

  const payload = {
    BusinessShortCode: config.shortCode,
    Password: password,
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

  const url = `${config.baseUrl}/mpesa/stkpush/v1/processrequest`;
  mpesaLog("stk:request", {
    url,
    timestamp,
    amount: payload.Amount,
    phone: maskPhone(input.phone),
    partyB: payload.PartyB,
    callbackUrl: payload.CallBackURL,
    accountReference: payload.AccountReference,
    transactionDesc: payload.TransactionDesc,
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();
  let data: {
    MerchantRequestID?: string;
    CheckoutRequestID?: string;
    CustomerMessage?: string;
    errorMessage?: string;
    errorCode?: string;
    ResponseCode?: string;
    ResponseDescription?: string;
  };
  try {
    data = JSON.parse(rawText) as typeof data;
  } catch {
    mpesaError("stk:invalid-json", new Error("Non-JSON response"), {
      status: response.status,
      bodyPreview: rawText.slice(0, 500),
    });
    throw new Error("Invalid STK push response from M-Pesa");
  }

  mpesaLog("stk:response", {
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

  if (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) {
    const detail =
      data.errorMessage ??
      data.errorCode ??
      data.ResponseDescription ??
      data.CustomerMessage ??
      "STK push request failed";
    throw new Error(detail);
  }

  return {
    merchantRequestId: data.MerchantRequestID,
    checkoutRequestId: data.CheckoutRequestID,
    customerMessage: data.CustomerMessage ?? "STK push sent. Check your phone.",
  };
}
