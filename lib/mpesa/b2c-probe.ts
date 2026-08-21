import { clearMpesaTokenCache, getMpesaAccessToken } from "@/lib/mpesa/auth";
import { getMpesaB2cConfig, getMpesaConfig } from "@/lib/mpesa/config";
import { headersSnapshot, maskSecret, mpesaLog } from "@/lib/mpesa/logger";

export type B2cProbeResult = {
  ok: boolean;
  httpStatus: number;
  responseCode: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  hint: string | null;
  endpoint: string;
};

/** Lightweight B2C API access check — does not send money (invalid phone / min amount). */
export async function probeB2cApiAccess(reqId?: string): Promise<B2cProbeResult> {
  const base = getMpesaConfig();
  const b2c = getMpesaB2cConfig();
  const endpoint = `${base.baseUrl}/mpesa/b2c/v1/paymentrequest`;

  mpesaLog(
    "b2c-probe:start",
    {
      env: base.env,
      endpoint,
      shortCode: b2c.shortCode,
      initiatorName: b2c.initiatorName,
      credentialFingerprint: maskSecret(b2c.securityCredential),
      resultUrl: b2c.resultUrl,
    },
    reqId,
  );

  clearMpesaTokenCache();
  const token = await getMpesaAccessToken({ forceRefresh: true, reqId });

  const payload = {
    OriginatorConversationID: `${b2c.shortCode}_probe_${Date.now()}`,
    InitiatorName: b2c.initiatorName,
    SecurityCredential: b2c.securityCredential,
    CommandID: b2c.commandId,
    Amount: 10,
    PartyA: b2c.shortCode,
    PartyB: "00000000000",
    Remarks: "B2C probe",
    QueueTimeOutURL: b2c.queueTimeoutUrl,
    ResultURL: b2c.resultUrl,
    Occassion: "Probe",
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const rawText = await response.text();
  let data: {
    ResponseCode?: string;
    errorCode?: string;
    errorMessage?: string;
  } = {};

  try {
    data = JSON.parse(rawText) as typeof data;
  } catch {
    /* ignore */
  }

  mpesaLog(
    "b2c-probe:response",
    {
      httpStatus: response.status,
      headers: headersSnapshot(response),
      responseCode: data.ResponseCode ?? null,
      errorCode: data.errorCode ?? null,
      bodyPreview: rawText.replace(/\s+/g, " ").trim().slice(0, 500),
    },
    reqId,
  );

  const errorMessage = data.errorMessage ?? null;
  const errorCode = data.errorCode ?? null;
  const apiproductMissing =
    /no apiproduct match/i.test(errorMessage ?? "") || errorCode === "401.002.01";

  let hint: string | null = null;
  if (apiproductMissing) {
    hint =
      "Your Daraja app can authenticate (OAuth) but B2C is not subscribed. In the Safaricom Daraja portal, open your app → APIs → enable/subscribe to B2C (Business to Customer) API, then regenerate the initiator security credential for your production shortcode.";
  } else if (!response.ok && /initiator/i.test(errorMessage ?? "")) {
    hint =
      "B2C initiator name or security credential is wrong. Confirm MPESA_B2C_INITIATOR_NAME matches Daraja exactly and MPESA_B2C_SECURITY_CREDENTIAL was encrypted for production.";
  }

  const ok =
    response.ok &&
    data.ResponseCode === "0" &&
    !apiproductMissing;

  return {
    ok,
    httpStatus: response.status,
    responseCode: data.ResponseCode ?? null,
    errorCode,
    errorMessage,
    hint,
    endpoint,
  };
}
