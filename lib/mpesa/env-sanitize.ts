/** Remove invisible chars that break Vercel / copy-paste credentials. */
export function sanitizeEnvValue(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .replace(/[\r\n\u0000]/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();
}

/** Char codes for debugging mismatches (no secret values). */
export function charCodeSample(value: string, count = 3): number[] {
  const codes: number[] = [];
  for (let i = 0; i < Math.min(count, value.length); i += 1) {
    codes.push(value.charCodeAt(i));
  }
  if (value.length > count) {
    for (let i = value.length - count; i < value.length; i += 1) {
      codes.push(value.charCodeAt(i));
    }
  }
  return codes;
}
