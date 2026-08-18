import { getMpesaConfig, resolveStkShortCodes } from "@/lib/mpesa/config";
import { clearMpesaTokenCache, getMpesaAccessToken, isInvalidAccessTokenError } from "@/lib/mpesa/auth";
import { mpesaTimestamp } from "@/lib/mpesa/timestamp";
import { mpesaLog, mpesaError, headersSnapshot } from "@/lib/mpesa/logger";

export type StkQueryResult = {
  checkoutRequestId: string;
  resultCode: number | null;
  resultDesc: string;
  inProgress: boolean;
};

type StkQueryResponse = {
  ResponseCode?: string;
  ResponseDescription?: string;
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResultCode?: string | number;
  ResultDesc?: string;
  errorMessage?: string;
  errorCode?: string;
};

const STILL_PROCESSING_CODES = new Set([4999]);

function encodePassword(shortCode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortCode}${passkey}${timestamp}`).toString("base64");
}

export function parseMpesaResultCode(value: unknown): number | null {
  if (value === "" || value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function postStkQuery(
  token: string,
  payload: Record<string, string>,
  baseUrl: string,
  reqId?: string,
): Promise<{ response: Response; data: StkQueryResponse; rawText: string }> {
  const url = `${baseUrl}/mpesa/stkpushquery/v1/query`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const rawText = await response.text();
  let data: StkQueryResponse = {};
  try {
    data = JSON.parse(rawText) as StkQueryResponse;
  } catch {
    mpesaError(
      "stk-query:invalid-json",
      new Error("Non-JSON STK query response"),
      { status: response.status, bodyPreview: rawText.slice(0, 400) },
      reqId,
    );
  }
  return { response, data, rawText };
}

/** Ask Daraja whether an STK payment has completed. */
export async function queryStkPushStatus(
  checkoutRequestId: string,
  reqId?: string,
): Promise<StkQueryResult> {
  const config = getMpesaConfig();
  const { passwordShortCode } = resolveStkShortCodes(config);
  const timestamp = mpesaTimestamp();
  const payload = {
    BusinessShortCode: passwordShortCode,
    Password: encodePassword(passwordShortCode, config.passkey, timestamp),
    Timestamp: timestamp,
    CheckoutRequestID: checkoutRequestId,
  };

  mpesaLog("stk-query:request", { checkoutRequestId, shortCode: passwordShortCode }, reqId);

  let token = await getMpesaAccessToken({ reqId });
  let { response, data, rawText } = await postStkQuery(token, payload, config.baseUrl, reqId);

  const detail = data.errorMessage ?? data.errorCode ?? data.ResponseDescription ?? "";
  if ((!response.ok || data.ResultCode == null) && isInvalidAccessTokenError(detail)) {
    clearMpesaTokenCache();
    token = await getMpesaAccessToken({ forceRefresh: true, reqId });
    ({ response, data, rawText } = await postStkQuery(token, payload, config.baseUrl, reqId));
  }

  const resultCode = parseMpesaResultCode(data.ResultCode);
  const resultDesc = data.ResultDesc ?? data.ResponseDescription ?? data.errorMessage ?? "Unknown STK query result";

  mpesaLog(
    "stk-query:response",
    {
      checkoutRequestId,
      httpStatus: response.status,
      headers: headersSnapshot(response),
      responseCode: data.ResponseCode ?? null,
      resultCode,
      resultDesc,
      bodyPreview: rawText.slice(0, 500),
    },
    reqId,
  );

  const inProgress =
    resultCode == null ||
    STILL_PROCESSING_CODES.has(resultCode) ||
    (resultCode !== 0 && /being processed|request is being processed/i.test(resultDesc));

  return {
    checkoutRequestId: data.CheckoutRequestID ?? checkoutRequestId,
    resultCode,
    resultDesc,
    inProgress,
  };
}
