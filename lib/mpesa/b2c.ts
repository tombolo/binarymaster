import { clearMpesaTokenCache, getMpesaAccessToken, isInvalidAccessTokenError } from "@/lib/mpesa/auth";
import { getMpesaB2cConfig, getMpesaConfig } from "@/lib/mpesa/config";
import {
  credentialFingerprint,
  maskPhone,
  mpesaError,
  mpesaLog,
  mpesaRequestId,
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

async function postB2cPayment(
  token: string,
  payload: Record<string, string | number>,
  baseUrl: string,
  reqId?: string,
): Promise<{ response: Response; data: B2cApiResponse; rawText: string; durationMs: number }> {
  const url = `${baseUrl}/mpesa/b2c/v3/paymentrequest`;
  const started = Date.now();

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

  mpesaLog(
    "b2c:response",
    {
      status: response.status,
      ok: response.ok,
      durationMs: Date.now() - started,
      responseCode: data.ResponseCode ?? null,
      conversationId: data.ConversationID ?? null,
      originatorConversationId: data.OriginatorConversationID ?? null,
      bodyPreview: rawText.replace(/\s+/g, " ").trim().slice(0, 400),
    },
    reqId,
  );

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
    Remarks: (input.remarks ?? "Passtrades withdrawal").slice(0, 100),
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
    mpesaError("b2c:failed", new Error(detail), { responseCode: data.ResponseCode ?? null }, reqId);
    throw new Error(
      `${detail}. Verify MPESA_B2C_INITIATOR_NAME, MPESA_B2C_SECURITY_CREDENTIAL, and that your till/paybill has B2C disbursement enabled on Daraja.`,
    );
  }

  return {
    originatorConversationId,
    conversationId: data.ConversationID,
    responseDescription: data.ResponseDescription ?? "B2C payout queued",
    amountKes,
    phone: input.phone,
  };
}
