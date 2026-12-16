export type SmsProvider = "textbee" | "fast2sms";

export interface ClientSmsResult {
  ok: boolean;
  success?: boolean;
  provider?: SmsProvider;
  fallbackUsed?: boolean;
  simulated: boolean;
  to?: string;
  error?: string;
}

export interface RequestOtpResult {
  ok: boolean;
  success?: boolean;
  provider?: SmsProvider;
  fallbackUsed?: boolean;
  simulated: boolean;
  challengeToken?: string;
  quota_exhausted?: boolean;
  error?: string;
}

export async function sendSmsViaApi(to: string, message: string): Promise<ClientSmsResult> {
  try {
    const res = await fetch("/api/send-sms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, message }),
    });
    const data = (await res.json()) as ClientSmsResult;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        success: false,
        simulated: false,
        error: data.error ?? "Failed to send SMS",
      };
    }
    return data;
  } catch {
    return { ok: false, success: false, simulated: false, error: "Network error reaching SMS gateway." };
  }
}

export async function requestOtpViaApi(
  to: string,
  purpose: "citizen_login" | "citizen_register" | "authority_login" | "password_reset",
): Promise<RequestOtpResult> {
  try {
    const res = await fetch("/api/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", to, purpose }),
    });
    const data = (await res.json()) as RequestOtpResult;
    if (!res.ok) {
      return { ok: false, simulated: false, error: data.error ?? "Could not send OTP." };
    }
    return data;
  } catch {
    return { ok: false, simulated: false, error: "Network error requesting OTP." };
  }
}

export async function verifyOtpViaApi(
  to: string,
  otp: string,
  challengeToken: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", to, otp, challengeToken }),
    });
    const data = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok) {
      return { ok: false, error: data.error ?? "Invalid OTP code." };
    }
    return data;
  } catch {
    return { ok: false, error: "Network error verifying OTP." };
  }
}
