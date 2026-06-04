import { getMpesaConfig } from "@/lib/mpesa/config";
import { getMpesaAccessToken } from "@/lib/mpesa/auth";
import { mpesaTimestamp } from "@/lib/mpesa/timestamp";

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
  const token = await getMpesaAccessToken();
  const timestamp = mpesaTimestamp();
  const password = encodePassword(config.shortCode, config.passkey, timestamp);

  const response = await fetch(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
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
    }),
  });

  const data = (await response.json()) as {
    MerchantRequestID?: string;
    CheckoutRequestID?: string;
    CustomerMessage?: string;
    errorMessage?: string;
    errorCode?: string;
  };

  if (
    !response.ok ||
    !data.MerchantRequestID ||
    !data.CheckoutRequestID
  ) {
    const detail = data.errorMessage ?? data.errorCode ?? "STK push request failed";
    throw new Error(detail);
  }

  return {
    merchantRequestId: data.MerchantRequestID,
    checkoutRequestId: data.CheckoutRequestID,
    customerMessage: data.CustomerMessage ?? "STK push sent. Check your phone.",
  };
}
