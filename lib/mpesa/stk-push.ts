import { getMpesaConfig, resolveStkShortCodes } from "@/lib/mpesa/config";
import { clearMpesaTokenCache, getMpesaAccessToken, isInvalidAccessTokenError } from "@/lib/mpesa/auth";
import {
  buildStkPreflightReport,
  buildSafeStkPayload,
  diagnoseStkApiError,
  summarizeConfigurationChecks,
} from "@/lib/mpesa/stk-diagnostics";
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
  passwordShortCode: string,
  reqId?: string,
): Promise<{ response: Response; data: StkResponseData; rawText: string; durationMs: number }> {
  const url = `${baseUrl}/mpesa/stkpush/v1/processrequest`;
  const started = Date.now();

  mpesaLog(
    "stk:http-post",
    {
      url,
      environment: baseUrl.includes("sandbox") ? "sandbox" : "production",
      bearerTokenFingerprint: credentialFingerprint(token),
      payload: buildSafeStkPayload(payload, passwordShortCode),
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
      httpStatus: response.status,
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
      responseBody: rawText,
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
  const { businessShortCode, partyB, passwordShortCode, mode } = resolveStkShortCodes(config);
  mpesaLog(
    "stk:init",
    {
      env: config.env,
      baseUrl: config.baseUrl,
      shortCode: config.shortCode,
      storeNumber: config.storeNumber,
      tillNumber: config.tillNumber,
      businessShortCode,
      partyB,
      passwordShortCode,
      stkMode: mode,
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
    Password: encodePassword(passwordShortCode, config.passkey, timestamp),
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

  const preflight = buildStkPreflightReport(config, input.phone, payload, passwordShortCode);
  const checkSummary = summarizeConfigurationChecks(preflight.configurationChecks);

  mpesaLog(
    "stk:preflight",
    {
      environment: preflight.environment,
      baseUrl: preflight.baseUrl,
      callbackUrl: preflight.callbackUrl,
      transactionType: preflight.transactionType,
      businessShortCode: preflight.businessShortCode,
      partyB: preflight.partyB,
      passwordShortCode: preflight.passwordShortCode,
      stkMode: preflight.stkMode,
      darajaShortCode: preflight.darajaShortCode,
      storeNumber: preflight.storeNumber,
      tillNumber: preflight.tillNumber,
      phone: preflight.phone,
      passkey: preflight.passkey,
      configurationChecks: preflight.configurationChecks,
      checkSummary,
      payload: preflight.safePayload,
    },
    reqId,
  );

  if (checkSummary.fail > 0) {
    mpesaLog(
      "stk:preflight-warnings",
      {
        failures: checkSummary.failures,
        message: "Configuration issues detected before STK Push — request will still be sent.",
      },
      reqId,
    );
  }

  mpesaLog("stk:access-token:fetch-start", { environment: config.env, baseUrl: config.baseUrl }, reqId);
  let token = await getMpesaAccessToken({ reqId });
  mpesaLog(
    "stk:access-token:ready",
    {
      environment: config.env,
      tokenFingerprint: credentialFingerprint(token),
      tokenLength: token.length,
    },
    reqId,
  );
  let { response, data, rawText, durationMs } = await postStkPush(
    token,
    payload,
    config.baseUrl,
    passwordShortCode,
    reqId,
  );
  logStkResponse("stk:response", response, data, rawText, durationMs, reqId);

  let detail = stkFailureDetail(data);
  if (
    (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) &&
    isInvalidAccessTokenError(detail)
  ) {
    mpesaLog("stk:retry-after-token-refresh", {}, reqId);
    clearMpesaTokenCache();
    token = await getMpesaAccessToken({ forceRefresh: true, reqId });
    ({ response, data, rawText, durationMs } = await postStkPush(
      token,
      payload,
      config.baseUrl,
      passwordShortCode,
      reqId,
    ));
    logStkResponse("stk:response-retry", response, data, rawText, durationMs, reqId);
    detail = stkFailureDetail(data);
  }

  if (!response.ok || !data.MerchantRequestID || !data.CheckoutRequestID) {
    const diagnosis = diagnoseStkApiError({
      detail,
      errorCode: data.errorCode ?? null,
      httpStatus: response.status,
      config,
    });

    mpesaError(
      "stk:diagnosis",
      new Error(diagnosis.errorMessage),
      {
        category: diagnosis.category,
        likelyMisconfiguration: diagnosis.likelyMisconfiguration,
        suggestedFix: diagnosis.suggestedFix,
        httpStatus: diagnosis.httpStatus,
        errorCode: diagnosis.errorCode,
        preflight: {
          businessShortCode: preflight.businessShortCode,
          partyB: preflight.partyB,
          transactionType: preflight.transactionType,
          stkMode: preflight.stkMode,
        },
      },
      reqId,
    );

    if (isInvalidAccessTokenError(detail)) {
      throw new Error(`${diagnosis.suggestedFix} (${detail})`);
    }

    throw new Error(`${detail} — ${diagnosis.suggestedFix}`);
  }

  return {
    merchantRequestId: data.MerchantRequestID,
    checkoutRequestId: data.CheckoutRequestID,
    customerMessage: data.CustomerMessage ?? "STK push sent. Check your phone.",
  };
}
