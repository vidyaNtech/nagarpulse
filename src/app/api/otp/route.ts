import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { normalizeIndianPhone, sendServerSms } from "@/lib/serverSms";

const OTP_TTL_MS = 5 * 60 * 1000;

function getOtpSecret(): string {
  return (
    process.env.OTP_SECRET ||
    process.env.TEXTBEE_API_KEY ||
    "nagarpulse_local_otp_hmac_secret_v1"
  );
}

function hashOtp(otp: string, phone: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${phone}:${otp}`)
    .digest("hex");
}

function signChallenge(payload: { phone: string; otpHash: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getOtpSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyChallengeToken(
  token: string,
): { phone: string; otpHash: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getOtpSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      phone?: string;
      otpHash?: string;
      exp?: number;
    };
    if (!parsed.phone || !parsed.otpHash || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return { phone: parsed.phone, otpHash: parsed.otpHash, exp: parsed.exp };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      to?: string;
      purpose?: string;
      otp?: string;
      challengeToken?: string;
    };

    if (body.action === "request") {
      const phone = normalizeIndianPhone(body.to ?? "");
      if (!phone) {
        return NextResponse.json(
          { ok: false, error: "Valid 10-digit registered mobile number is required." },
          { status: 400 },
        );
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const label =
        body.purpose === "authority_login"
          ? "Authority Login"
          : body.purpose === "citizen_register"
          ? "Citizen Registration"
          : "Citizen Sign-In";
      const message = `NagarPulse ${label} OTP: ${otp}. Valid for 5 minutes. Do not share this code.`;

      const smsRes = await sendServerSms(phone, message);
      if (!smsRes.ok) {
        return NextResponse.json(
          { ok: false, error: smsRes.error ?? "Failed to dispatch OTP." },
          { status: 400 },
        );
      }

      const challengeToken = signChallenge({
        phone,
        otpHash: hashOtp(otp, phone),
        exp: Date.now() + OTP_TTL_MS,
      });

      return NextResponse.json({
        ok: true,
        simulated: smsRes.simulated,
        challengeToken,
        // Only expose demoOtp when running in simulated/offline mode
        ...(smsRes.simulated ? { demoOtp: otp } : {}),
      });
    }

    if (body.action === "verify") {
      const phone = normalizeIndianPhone(body.to ?? "");
      const otp = (body.otp ?? "").trim();
      const token = body.challengeToken ?? "";

      if (!phone || !/^\d{6}$/.test(otp) || !token) {
        return NextResponse.json(
          { ok: false, error: "Invalid OTP verification payload." },
          { status: 400 },
        );
      }

      const parsed = verifyChallengeToken(token);
      if (!parsed || parsed.phone !== phone) {
        return NextResponse.json(
          { ok: false, error: "OTP expired or invalid for this mobile number. Request a new OTP." },
          { status: 401 },
        );
      }

      const candidateHash = hashOtp(otp, phone);
      const a = Buffer.from(candidateHash);
      const b = Buffer.from(parsed.otpHash);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json(
          { ok: false, error: "Incorrect 6-digit OTP code." },
          { status: 401 },
        );
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Unsupported OTP action." }, { status: 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Malformed request payload." },
      { status: 400 },
    );
  }
}
