import { NextRequest, NextResponse } from "next/server";
import { normalizeIndianPhoneTenDigits, sendServerSms } from "@/lib/serverSms";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      to?: unknown;
      phone?: unknown;
      message?: unknown;
      otp?: unknown;
    };
    const rawTo =
      typeof body?.to === "string"
        ? body.to
        : typeof body?.phone === "string"
        ? body.phone
        : "";
    const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
    const rawOtp =
      typeof body?.otp === "string" || typeof body?.otp === "number"
        ? String(body.otp).trim()
        : "";

    const message =
      rawMessage ||
      (rawOtp ? `Your NagarPulse verification OTP is ${rawOtp}. Valid for 5 minutes.` : "");

    const tenDigits = normalizeIndianPhoneTenDigits(rawTo);
    if (!tenDigits) {
      return NextResponse.json(
        { ok: false, success: false, error: "Valid 10-digit Indian mobile number is required." },
        { status: 400 },
      );
    }

    if (!message) {
      return NextResponse.json(
        { ok: false, success: false, error: "Message or OTP is required." },
        { status: 400 },
      );
    }

    const result = await sendServerSms(tenDigits, message);
    if (!result.ok) {
      // Return 200 with quota_exhausted flag so the client can bypass OTP gracefully
      return NextResponse.json(
        {
          ok: false,
          success: false,
          quota_exhausted: true,
          error: result.error ?? "Both TextBee and Fast2SMS gateways failed to deliver SMS.",
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      ok: true,
      success: true,
      provider: result.provider,
      fallbackUsed: Boolean(result.fallbackUsed),
      simulated: false,
      to: result.to,
    });
  } catch {
    return NextResponse.json(
      { ok: false, success: false, error: "Malformed request payload." },
      { status: 400 },
    );
  }
}
