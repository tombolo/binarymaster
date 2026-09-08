/** Server-side withdrawal debug logs (visible in Vercel / terminal). */

let requestSeq = 0;

export function withdrawalRequestId(): string {
  requestSeq += 1;
  return `withdrawal-${Date.now()}-${requestSeq}`;
}

function timestamp(): string {
  return new Date().toISOString();
}

export function withdrawalLog(
  step: string,
  details?: Record<string, unknown>,
  reqId?: string,
): void {
  const prefix = reqId ? `[withdrawal][${reqId}]` : "[withdrawal]";
  console.log(`${prefix} ${step}`, { at: timestamp(), ...(details ?? {}) });
}

export function withdrawalError(
  step: string,
  error: unknown,
  details?: Record<string, unknown>,
  reqId?: string,
): void {
  const prefix = reqId ? `[withdrawal][${reqId}]` : "[withdrawal]";
  const err =
    error instanceof Error
      ? { message: error.message, name: error.name, stack: error.stack?.split("\n").slice(0, 6) }
      : { raw: String(error) };
  console.error(`${prefix} ${step}`, { at: timestamp(), ...(details ?? {}), error: err });
}

/** Map withdrawal failures to HTTP status — most user-facing errors are 400. */
export function withdrawalHttpStatus(message: string): number {
  if (/unauthorized/i.test(message)) return 401;
  if (
    /insufficient|minimum|greater than zero|phone|m-pesa|mpesa|b2c|configured|daraja|invalid|credential|balance|security credential|initiator|shortcode|payout|withdrawal amount|valid m-pesa|locked|trade/i.test(
      message,
    )
  ) {
    return 400;
  }
  return 500;
}
