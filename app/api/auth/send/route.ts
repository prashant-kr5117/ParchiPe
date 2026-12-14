import { NextResponse } from "next/server";
import { demoAllowed, sendOtp, smsOn } from "@/lib/server/otp";
import { clientIp } from "@/lib/server/session";

/** Sends a login code by SMS. { phone, resend? } */
export async function POST(req: Request) {
  const { phone, resend } = (await req.json().catch(() => ({}))) as { phone?: string; resend?: boolean };
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) return NextResponse.json({ error: "Enter a 10-digit Indian mobile number." }, { status: 400 });
  const r = await sendOtp(digits, clientIp(req), !!resend);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true, demo: !smsOn() && demoAllowed() });
}

/** Lets the login page say whether codes come by SMS or the demo code is in use. */
export async function GET() {
  return NextResponse.json({ sms: smsOn(), demo: demoAllowed() });
}
