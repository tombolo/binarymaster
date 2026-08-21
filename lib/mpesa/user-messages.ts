/** User-facing text for common Safaricom STK callback results. */
export function mpesaFailureMessage(resultDesc: string | null, resultCode: number | null): string {
  const desc = (resultDesc ?? "").toLowerCase();
  const code = resultCode ?? -1;
  
  if (code === 1032 || desc.includes("cancelled")) {
    return "You cancelled the M-Pesa prompt. Try again when ready.";
  }
  if (code === 1037 || desc.includes("cannot be reached")) {
    return "M-Pesa could not reach your phone. Check signal and try again.";
  }
  if (code === 1 || desc.includes("insufficient")) {
    return "Insufficient M-Pesa balance for this amount.";
  }
  if (code === 2001 || desc.includes("wrong pin")) {
    return "Wrong M-Pesa PIN. You can try again.";
  }
  if (code === 1019 || desc.includes("expired")) {
    return "The payment request expired. Please try again.";
  }
  if (code === 2002 || desc.includes("agent number and store number entered do not match")) {
    return (
      "M-Pesa rejected this payment: the store/head office and till numbers in the STK request do not match your Safaricom account. " +
      "Your Daraja Go Live is likely on the till — you need to re-apply Go Live on Daraja using your store shortcode, get a new passkey, then set MPESA_SHORTCODE to the store, MPESA_STORE_NUMBER to the store, and MPESA_TILL_NUMBER to your till."
    );
  }
  if (desc.includes("merchant does not exist")) {
    return (
      "M-Pesa does not recognize the business shortcode in this STK request. " +
      "Use MPESA_SHORTCODE as your Go Live till with CustomerBuyGoodsOnline. Remove MPESA_HEAD_OFFICE unless Safaricom confirmed head-office STK for your account."
    );
  }
  if (desc.includes("unresolved reason type") || desc.includes("wrong pay type")) {
    return (
      "M-Pesa rejected the payment type for your business number. " +
      "If you use a Till (not Paybill), set MPESA_TRANSACTION_TYPE=CustomerBuyGoodsOnline on Vercel and redeploy."
    );
  }

  if (resultDesc) return resultDesc;
  return "M-Pesa payment failed. Please try again.";
}

/** User-facing text for B2C withdrawal / payout failures. */
export function withdrawalFailureMessage(detail: string): string {
  const lower = detail.toLowerCase();

  if (lower.includes("no apiproduct match") || lower.includes("apiproduct")) {
    return "Withdrawals are not available yet — the M-Pesa B2C payout API is not enabled on your Daraja app. Contact support.";
  }
  if (lower.includes("b2c api is not enabled")) {
    return "Withdrawals are not available yet — M-Pesa B2C must be enabled in the Safaricom Daraja portal. Please contact support.";
  }
  if (lower.includes("invalid access token")) {
    return "Withdrawal could not be processed right now. Please try again in a few minutes.";
  }
  if (lower.includes("initiator information is invalid") || lower.includes("security credential") || lower.includes("wrong pin") || lower.includes("2001")) {
    return "Withdrawal could not be processed — M-Pesa rejected the business initiator credentials. Contact support.";
  }
  if (lower.includes("insufficient") && lower.includes("balance")) {
    return "Our M-Pesa payout account has insufficient funds. Please try again later.";
  }
  if (lower.includes("not configured") || lower.includes("b2c")) {
    return "Withdrawals are temporarily unavailable. Please try again later.";
  }
  if (lower.includes("phone")) {
    return "Add a valid M-Pesa phone number to your account before withdrawing.";
  }

  return "Withdrawal could not be completed. Please try again later.";
}
