/**
 * WhatsApp unsaved-number Click-to-Chat helpers.
 * Uses https://api.whatsapp.com/send?phone=91<10digits>&text=<encodedMessage>
 * so dispatch works reliably even when the Subordinate's number is NOT saved in contacts.
 */

/** Strictly strips +, spaces, dashes, leading 0 / 91 and returns `91` + 10 digits, or null if invalid. */
export function sanitizeWhatsAppPhone91(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  // Strip repeated leading zeros
  digits = digits.replace(/^0+/, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits;
  }
  if (digits.length > 10 && digits.startsWith("91")) {
    const tail = digits.slice(-10);
    return /^\d{10}$/.test(tail) ? `91${tail}` : null;
  }
  if (digits.length >= 10) {
    const tail = digits.slice(-10);
    return /^\d{10}$/.test(tail) ? `91${tail}` : null;
  }
  return null;
}

/** Builds an unsaved-number Click-to-Chat URL via api.whatsapp.com/send. */
export function buildWhatsAppSendUrl(phoneRaw: string | undefined | null, message: string): string {
  const phone91 = sanitizeWhatsAppPhone91(phoneRaw);
  const encoded = encodeURIComponent(message);
  if (!phone91) {
    return `https://api.whatsapp.com/send?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?phone=${phone91}&text=${encoded}`;
}
