import { clearMpesaTokenCache, getMpesaAccessToken, isInvalidAccessTokenError } from "@/lib/mpesa/auth";
import { getMpesaB2cConfig, getMpesaConfig } from "@/lib/mpesa/config";
import { BRAND_NAME } from "@/lib/brand";
import {
  credentialFingerprint,
  headersSnapshot,
  maskPhone,
  maskSecret,
  mpesaError,
  mpesaLog,
  mpesaRequestId,
  mpesaWarn,
} from "@/lib/mpesa/logger";

type B2cApiResponse = {
  OriginatorConversationID?: string;
  ConversationID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  errorCode?: string;
  errorMessage?: string;
};

export type B2cPayoutResult = {
  originatorConversationId: string;
  conversationId: string;
  responseDescription: string;
  amountKes: number;
  phone: string;
};

function buildOriginatorConversationId(withdrawalId: string, shortCode: string): string {
  const suffix = withdrawalId.replace(/[^a-zA-Z0-9]/g, "").slice(-12);
  return `${shortCode}_wd_${suffix}_${Date.now()}`;
}

function parseB2cFailure(data: B2cApiResponse, httpStatus: number): string {
  const detail =
    data.ResponseDescription ??
    data.errorMessage ??
    data.errorCode ??
    `M-Pesa B2C request failed (HTTP ${httpStatus})`;

  if (data.ResponseCode && data.ResponseCode !== "0") {
    return `${detail} (code ${data.ResponseCode})`;
  }

  return detail;
}

function logB2cPayload(
  payload: Record<string, string | number>,
  reqId?: string,
): void {
  const safe = { ...payload };
  if (typeof safe.SecurityCredential === "string") {
    safe.SecurityCredential = maskSecret(safe.SecurityCredential);
  }
  mpesaLog("b2c:request-payload", safe, reqId);
}

async function postB2cPayment(
  token: string,
  payload: Record<string, string | number>,
  baseUrl: string,
  reqId?: string,
): Promise<{ response: Response; data: B2cApiResponse; rawText: string; durationMs: number }> {
  // Production apps are provisioned on v1 (Daraja Go Live email lists /mpesa/b2c/v1/paymentrequest).
  const url = `${baseUrl}/mpesa/b2c/v1/paymentrequest`;
  const started = Date.now();

  logB2cPayload(payload, reqId);
  mpesaLog(
    "b2c:request",
    {
      url,
      tokenFingerprint: credentialFingerprint(token),
      partyA: payload.PartyA,
      partyB: maskPhone(String(payload.PartyB)),
      amountKes: payload.Amount,
      originatorConversationId: payload.OriginatorConversationID,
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
    cache: "no-store",
  });

  const rawText = await response.text();
  let data: B2cApiResponse = {};

  try {
    data = JSON.parse(rawText) as B2cApiResponse;
  } catch {
    data = {};
  }

  const bodyPreview = rawText.replace(/\s+/g, " ").trim().slice(0, 600);
  const logDetails = {
    status: response.status,
    ok: response.ok,
    durationMs: Date.now() - started,
    responseCode: data.ResponseCode ?? null,
    conversationId: data.ConversationID ?? null,
    originatorConversationId: data.OriginatorConversationID ?? null,
    errorCode: data.errorCode ?? null,
    errorMessage: data.errorMessage ?? null,
    headers: headersSnapshot(response),
    bodyPreview,
  };

  if (!response.ok || data.ResponseCode !== "0") {
    mpesaWarn("b2c:response-failure", logDetails, reqId);
    if (/no apiproduct match/i.test(data.errorMessage ?? "")) {
      mpesaWarn(
        "b2c:apiproduct-missing",
        {
          hint:
            "Daraja OAuth works but B2C API is not subscribed on this app. Enable B2C in Daraja portal → APIs.",
        },
        reqId,
      );
    }
  } else {
    mpesaLog("b2c:response", logDetails, reqId);
  }

  return { response, data, rawText, durationMs: Date.now() - started };
}

export async function initiateB2cPayout(input: {
  phone: string;
  amountKes: number;
  withdrawalId: string;
  remarks?: string;
  reqId?: string;
}): Promise<B2cPayoutResult> {
  const reqId = input.reqId ?? mpesaRequestId();
  const b2c = getMpesaB2cConfig();
  const base = getMpesaConfig();
  const amountKes = Math.round(input.amountKes);

  if (amountKes < 10) {
    throw new Error("Withdrawal amount is too small for M-Pesa payout (minimum 10 KES).");
  }

  const originatorConversationId = buildOriginatorConversationId(input.withdrawalId, b2c.shortCode);
  const payload = {
    OriginatorConversationID: originatorConversationId,
    InitiatorName: b2c.initiatorName,
    SecurityCredential: b2c.securityCredential,
    CommandID: b2c.commandId,
    Amount: amountKes,
    PartyA: b2c.shortCode,
    PartyB: input.phone,
    Remarks: (input.remarks ?? `${BRAND_NAME} withdrawal`).slice(0, 100),
    QueueTimeOutURL: b2c.queueTimeoutUrl,
    ResultURL: b2c.resultUrl,
    Occassion: "Withdrawal",
  };

  mpesaLog(
    "b2c:init",
    {
      env: base.env,
      shortCode: b2c.shortCode,
      phone: maskPhone(input.phone),
      amountKes,
      withdrawalId: input.withdrawalId,
      originatorConversationId,
      resultUrl: b2c.resultUrl,
      queueTimeoutUrl: b2c.queueTimeoutUrl,
    },
    reqId,
  );

  let token = await getMpesaAccessToken({ reqId });
  mpesaLog(
    "b2c:access-token:ready",
    { tokenFingerprint: credentialFingerprint(token) },
    reqId,
  );

  let { response, data } = await postB2cPayment(token, payload, base.baseUrl, reqId);
  let detail = parseB2cFailure(data, response.status);

  if (
    (!response.ok || data.ResponseCode !== "0" || !data.ConversationID) &&
    isInvalidAccessTokenError(detail)
  ) {
    mpesaLog("b2c:retry-after-token-refresh", {}, reqId);
    clearMpesaTokenCache();
    token = await getMpesaAccessToken({ forceRefresh: true, reqId });
    ({ response, data } = await postB2cPayment(token, payload, base.baseUrl, reqId));
    detail = parseB2cFailure(data, response.status);
  }

  if (!response.ok || data.ResponseCode !== "0" || !data.ConversationID) {
    mpesaError(
      "b2c:failed",
      new Error(detail),
      {
        responseCode: data.ResponseCode ?? null,
        errorCode: data.errorCode ?? null,
        httpStatus: response.status,
        rawBodyPreview: detail,
      },
      reqId,
    );
    console.error("[admin-approve] B2C HTTP/API error", {
      reqId,
      httpStatus: response.status,
      responseCode: data.ResponseCode ?? null,
      errorCode: data.errorCode ?? null,
      errorMessage: data.errorMessage ?? null,
      responseDescription: data.ResponseDescription ?? null,
      detail,
    });
    if (/no apiproduct match/i.test(detail)) {
      throw new Error(
        "M-Pesa B2C API is not enabled on your Daraja app (no apiproduct match). Subscribe to B2C in the Safaricom Daraja portal.",
      );
    }
    throw new Error(detail);
  }

  console.log("[admin-approve] B2C API accepted request", {
    reqId,
    responseCode: data.ResponseCode,
    conversationId: data.ConversationID,
    originatorConversationId: data.OriginatorConversationID ?? originatorConversationId,
    responseDescription: data.ResponseDescription ?? null,
    partyA: b2c.shortCode,
    partyBMasked: maskPhone(input.phone),
    amountKes,
    resultUrl: b2c.resultUrl,
  });

  return {
    originatorConversationId,
    conversationId: data.ConversationID,
    responseDescription: data.ResponseDescription ?? "B2C payout queued",
    amountKes,
    phone: input.phone,
  };
}
