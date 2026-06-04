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
      "M-Pesa rejected this payment because the configured shortcode and your Daraja business number do not match. " +
      "Verify that MPESA_SHORTCODE is your actual live BuyGoods/Till number, not an agent number, and that your Daraja app is linked to the same store/agent pairing."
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
