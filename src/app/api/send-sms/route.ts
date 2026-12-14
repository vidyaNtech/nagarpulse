import { NextRequest, NextResponse } from "next/server";
import { sendServerSms } from "@/lib/serverSms";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { to?: unknown; message?: unknown };
    const to = typeof body?.to === "string" ? body.to : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!to || !message) {
      return NextResponse.json(
        { ok: false, error: "Both 'to' and 'message' are required." },
        { status: 400 },
      );
    }

    const result = await sendServerSms(to, message);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error ?? "Failed to send SMS." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      simulated: result.simulated,
      to: result.to,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Malformed request payload." },
      { status: 400 },
    );
  }
}
