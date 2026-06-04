/** Server-side M-Pesa debug logs (visible in Vercel / terminal). */

export function maskPhone(phone: string): string {
  if (phone.length < 8) return "***";
  return `${phone.slice(0, 6)}***${phone.slice(-2)}`;
}

export function maskSecret(value: string): string {
  if (value.length < 8) return "(set)";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function mpesaLog(step: string, details?: Record<string, unknown>): void {
  if (details && Object.keys(details).length > 0) {
    console.log(`[mpesa] ${step}`, details);
  } else {
    console.log(`[mpesa] ${step}`);
  }
}

export function mpesaWarn(step: string, details?: Record<string, unknown>): void {
  if (details && Object.keys(details).length > 0) {
    console.warn(`[mpesa] ${step}`, details);
  } else {
    console.warn(`[mpesa] ${step}`);
  }
}

export function mpesaError(step: string, error: unknown, details?: Record<string, unknown>): void {
  const err =
    error instanceof Error
      ? { message: error.message, name: error.name, stack: error.stack }
      : { raw: String(error) };
  console.error(`[mpesa] ${step}`, { ...details, error: err });
}
