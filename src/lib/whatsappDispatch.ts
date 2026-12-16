/**
 * WhatsApp unsaved-number Click-to-Chat helpers.
 * Uses https://api.whatsapp.com/send?phone=91<10digits>&text=<encodedMessage>
 * so dispatch works reliably even when the Subordinate's number is NOT saved in contacts.
 */

/** Strictly strips non-digits, leading 0 / +91 and returns `91` + 10 digits, or null if invalid. */
export function sanitizeWhatsAppPhone91(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  digits = digits.replace(/^0+/, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    const clean10 = digits.slice(2);
    return /^\d{10}$/.test(clean10) ? `91${clean10}` : null;
  }
  if (digits.length > 10 && digits.startsWith("91")) {
    const clean10 = digits.slice(-10);
    return /^\d{10}$/.test(clean10) ? `91${clean10}` : null;
  }
  if (digits.length >= 10) {
    const clean10 = digits.slice(-10);
    return /^\d{10}$/.test(clean10) ? `91${clean10}` : null;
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

/** Copies text with clipboard API + mobile-safe textarea fallback. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  if (typeof document !== "undefined") {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}
