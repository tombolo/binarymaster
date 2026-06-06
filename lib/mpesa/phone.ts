/** Normalize Kenyan numbers to 2547XXXXXXXX */
export function normalizeMpesaPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("254") && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith("0") && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  if (digits.startsWith("7") && digits.length === 9) {
    return `254${digits}`;
  }
  if (digits.startsWith("1") && digits.length === 9) {
    return `254${digits}`;
  }

  return null;
}

/** Display stored 254… number as 07XXXXXXXX for Kenyan users. */
export function formatMpesaPhoneDisplay(phone: string): string {
  if (phone.startsWith("254") && phone.length === 12) {
    return `0${phone.slice(3)}`;
  }
  return phone;
}
