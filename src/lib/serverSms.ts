/**
 * Server-only 2-tier SMS delivery helper:
 * Tier 1: TextBee SMS Gateway (Primary)
 * Tier 2: Fast2SMS API (Automatic Backup)
 * Strictly reads TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID, and FAST2SMS_API_KEY from process.env.
 */

export type SmsProvider = "textbee" | "fast2sms";

export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^\d+]/g, "");
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^91\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+91\d{10}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\+\d{10,15}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function extractTenDigitIndianPhone(formattedPhone: string): string | null {
  const digits = formattedPhone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 10) {
    return digits;
  }
  return null;
}

export interface SendSmsResult {
  ok: boolean;
  success: boolean;
  provider?: SmsProvider;
  fallbackUsed?: boolean;
  simulated: boolean;
  to: string;
  error?: string;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 10000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function sendServerSms(to: string, message: string): Promise<SendSmsResult> {
  const formattedPhone = normalizeIndianPhone(to);
  if (!formattedPhone) {
    return {
      ok: false,
      success: false,
      simulated: false,
      to,
      error: "Invalid phone number. Expected a 10-digit Indian mobile number.",
    };
  }

  const tenDigitPhone = extractTenDigitIndianPhone(formattedPhone);
  const textbeeKey = process.env.TEXTBEE_API_KEY?.trim();
  const textbeeDeviceId = process.env.TEXTBEE_DEVICE_ID?.trim();
  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();

  const errors: string[] = [];

  // ── Tier 1: TextBee SMS Gateway (Primary) ───────────────────────────────────
  if (textbeeKey) {
    const endpoint = textbeeDeviceId
      ? `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(textbeeDeviceId)}/send-sms`
      : "https://api.textbee.dev/api/v1/gateway/send-sms";

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": textbeeKey,
          },
          body: JSON.stringify({
            recipients: [formattedPhone],
            message,
          }),
        },
        10000,
      );

      const rawText = await response.text();
      console.log(`[SMS][TextBee] HTTP ${response.status}:`, rawText);

      if (response.status === 200 || response.status === 201 || response.ok) {
        return {
          ok: true,
          success: true,
          provider: "textbee",
          fallbackUsed: false,
          simulated: false,
          to: formattedPhone,
        };
      }

      errors.push(`TextBee (${response.status}): ${rawText || response.statusText}`);
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : "TextBee network/timeout error";
      console.error("[SMS][TextBee] Request error:", reason);
      errors.push(`TextBee error: ${reason}`);
    }
  } else {
    errors.push("TextBee unconfigured (TEXTBEE_API_KEY missing)");
  }

  // ── Tier 2: Fast2SMS API (Automatic SMS Backup) ─────────────────────────────
  if (fast2smsKey && tenDigitPhone) {
    try {
      const response = await fetchWithTimeout(
        "https://www.fast2sms.com/dev/bulkV2",
        {
          method: "POST",
          headers: {
            authorization: fast2smsKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            route: "q",
            message,
            numbers: tenDigitPhone,
          }),
        },
        10000,
      );

      const rawText = await response.text();
      console.log(`[SMS][Fast2SMS] HTTP ${response.status}:`, rawText);

      let parsed: { return?: boolean; message?: string | string[] } | null = null;
      try {
        parsed = JSON.parse(rawText) as { return?: boolean; message?: string | string[] };
      } catch {
        parsed = null;
      }

      if (response.ok && parsed?.return === true) {
        return {
          ok: true,
          success: true,
          provider: "fast2sms",
          fallbackUsed: true,
          simulated: false,
          to: formattedPhone,
        };
      }

      const fastMsg = Array.isArray(parsed?.message)
        ? parsed?.message.join("; ")
        : parsed?.message;
      errors.push(`Fast2SMS (${response.status}): ${fastMsg || rawText || response.statusText}`);
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : "Fast2SMS network/timeout error";
      console.error("[SMS][Fast2SMS] Request error:", reason);
      errors.push(`Fast2SMS error: ${reason}`);
    }
  } else if (!fast2smsKey) {
    errors.push("Fast2SMS unconfigured (FAST2SMS_API_KEY missing)");
  } else {
    errors.push("Fast2SMS requires a 10-digit Indian mobile number");
  }

  // ── Real Error Reporting (Zero Silent Fake Success) ──────────────────────────
  return {
    ok: false,
    success: false,
    simulated: false,
    to: formattedPhone,
    error: errors.join(" | ") || "Both TextBee and Fast2SMS gateways failed.",
  };
}
