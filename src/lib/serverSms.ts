/**
 * Server-only 2-tier SMS delivery helper:
 * Tier 1: TextBee SMS Gateway (Primary)
 * Tier 2: Fast2SMS API (Automatic Backup on limit / failure / timeout)
 * Strictly reads TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID, and FAST2SMS_API_KEY from process.env.
 */

export type SmsProvider = "textbee" | "fast2sms";

export function normalizeIndianPhoneTenDigits(raw: string): string | null {
  let digits = raw.trim().replace(/\D/g, "");
  digits = digits.replace(/^0+/, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  return /^\d{10}$/.test(digits) ? digits : null;
}

export function normalizeIndianPhone(raw: string): string | null {
  const tenDigits = normalizeIndianPhoneTenDigits(raw);
  if (tenDigits) {
    return `+91${tenDigits}`;
  }
  const cleaned = raw.trim().replace(/[^\d+]/g, "");
  if (/^\+\d{10,15}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function extractTenDigitIndianPhone(formattedPhone: string): string | null {
  return normalizeIndianPhoneTenDigits(formattedPhone);
}

/** Extracts a clean human-readable message from an arbitrary JSON/text gateway response (never raw JSON). */
function extractCleanGatewayError(rawText: string, fallback: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return fallback;
  try {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    const dataObj = obj.data && typeof obj.data === "object" ? (obj.data as Record<string, unknown>) : null;
    const candidate = obj.message ?? obj.error ?? dataObj?.message ?? dataObj?.error;
    if (Array.isArray(candidate)) {
      const joined = candidate.filter((x) => typeof x === "string").join("; ").trim();
      if (joined) return joined;
    }
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
    if (obj.hasReachedLimit === true || dataObj?.hasReachedLimit === true) {
      return "Daily TextBee SMS limit reached.";
    }
    return fallback;
  } catch {
    return trimmed.startsWith("{") || trimmed.startsWith("[") ? fallback : trimmed;
  }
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
  const tenDigitPhone = normalizeIndianPhoneTenDigits(to);
  const formattedPhone = tenDigitPhone ? `+91${tenDigitPhone}` : normalizeIndianPhone(to);
  if (!formattedPhone || !tenDigitPhone) {
    return {
      ok: false,
      success: false,
      simulated: false,
      to,
      error: "Invalid phone number. Expected a 10-digit Indian mobile number.",
    };
  }

  const textbeeKey = process.env.TEXTBEE_API_KEY?.trim();
  const textbeeDeviceId = process.env.TEXTBEE_DEVICE_ID?.trim();
  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();

  let primaryFailReason = "";

  // ── Tier 1: TextBee SMS Gateway (Primary) ───────────────────────────────────
  if (textbeeKey && textbeeDeviceId) {
    const endpoint = `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(textbeeDeviceId)}/send-sms`;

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

      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      const dataObj =
        parsed?.data && typeof parsed.data === "object"
          ? (parsed.data as Record<string, unknown>)
          : null;
      const hasReachedLimit =
        parsed?.hasReachedLimit === true || dataObj?.hasReachedLimit === true;

      if (response.ok && response.status !== 429 && !hasReachedLimit) {
        return {
          ok: true,
          success: true,
          provider: "textbee",
          fallbackUsed: false,
          simulated: false,
          to: formattedPhone,
        };
      }

      primaryFailReason =
        response.status === 429 || hasReachedLimit
          ? "Daily TextBee limit reached"
          : extractCleanGatewayError(rawText, `TextBee gateway error (HTTP ${response.status})`);
      console.warn(`[SMS][TextBee] Failing over to Fast2SMS: ${primaryFailReason}`);
    } catch (err: unknown) {
      primaryFailReason = err instanceof Error ? err.message : "TextBee network or timeout error";
      console.error("[SMS][TextBee] Request error, failing over to Fast2SMS:", primaryFailReason);
    }
  } else {
    primaryFailReason = !textbeeKey
      ? "TextBee API key not configured"
      : "TextBee device ID not configured";
  }

  // ── Tier 2: Fast2SMS API (Automatic SMS Backup) ─────────────────────────────
  if (fast2smsKey) {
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

      const cleanFastErr = extractCleanGatewayError(
        rawText,
        `Fast2SMS delivery failed (HTTP ${response.status})`,
      );
      return {
        ok: false,
        success: false,
        simulated: false,
        to: formattedPhone,
        error: cleanFastErr,
      };
    } catch (err: unknown) {
      const reason = err instanceof Error ? err.message : "Fast2SMS network or timeout error";
      console.error("[SMS][Fast2SMS] Request error:", reason);
      return {
        ok: false,
        success: false,
        simulated: false,
        to: formattedPhone,
        error: `Fast2SMS delivery failed: ${reason}`,
      };
    }
  }

  // ── Real Error Reporting (Zero Silent Fake Success, Clean String) ───────────
  return {
    ok: false,
    success: false,
    simulated: false,
    to: formattedPhone,
    error: primaryFailReason
      ? `${primaryFailReason}. Fast2SMS backup key is not configured.`
      : "SMS gateway is not configured.",
  };
}
