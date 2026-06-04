/** Server-side M-Pesa debug logs (visible in Vercel / terminal). */

let requestSeq = 0;

export function mpesaRequestId(): string {
  requestSeq += 1;
  return `mpesa-${Date.now()}-${requestSeq}`;
}

function timestamp(): string {
  return new Date().toISOString();
}

export function maskPhone(phone: string): string {
  if (phone.length < 8) return "***";
  return `${phone.slice(0, 6)}***${phone.slice(-2)}`;
}

export function maskSecret(value: string): string {
  if (!value) return "(empty)";
  if (value.length < 8) return `(len=${value.length})`;
  return `${value.slice(0, 4)}…${value.slice(-4)} (len=${value.length})`;
}

/** Safe fingerprint to compare Vercel vs local without exposing secrets. */
export function credentialFingerprint(value: string): string {
  if (!value) return "empty";
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return `fp_${Math.abs(hash)}_len${value.length}`;
}

export function mpesaLog(step: string, details?: Record<string, unknown>, reqId?: string): void {
  const prefix = reqId ? `[mpesa][${reqId}]` : "[mpesa]";
  const payload = { at: timestamp(), ...(details ?? {}) };
  if (Object.keys(payload).length > 1) {
    console.log(`${prefix} ${step}`, payload);
  } else {
    console.log(`${prefix} ${step}`, { at: timestamp() });
  }
}

export function mpesaWarn(step: string, details?: Record<string, unknown>, reqId?: string): void {
  const prefix = reqId ? `[mpesa][${reqId}]` : "[mpesa]";
  console.warn(`${prefix} ${step}`, { at: timestamp(), ...(details ?? {}) });
}

export function mpesaError(
  step: string,
  error: unknown,
  details?: Record<string, unknown>,
  reqId?: string,
): void {
  const prefix = reqId ? `[mpesa][${reqId}]` : "[mpesa]";
  const err =
    error instanceof Error
      ? { message: error.message, name: error.name, stack: error.stack?.split("\n").slice(0, 6) }
      : { raw: String(error) };
  console.error(`${prefix} ${step}`, { at: timestamp(), ...(details ?? {}), error: err });
}

/** Log response headers as a plain object (Safaricom debugging). */
export function headersSnapshot(response: Response): Record<string, string> {
  const out: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}
