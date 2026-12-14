import { NextResponse } from "next/server";
import { loginMode, sendOtp } from "@/lib/server/otp";
import { hasPin } from "@/lib/server/pin";
import { clientIp } from "@/lib/server/session";

/**
 * Starts a login. { phone, resend? }
 * mode "sms": a code is sent by SMS. "pin": no SMS yet, so the number logs in with its PIN
 * (hasPin false means this is its first login and it must choose one). "demo": local demo code.
 */
export async function POST(req: Request) {
  const { phone, resend } = (await req.json().catch(() => ({}))) as { phone?: string; resend?: boolean };
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) return NextResponse.json({ error: "Enter a 10-digit Indian mobile number." }, { status: 400 });
  const r = await sendOtp(digits, clientIp(req), !!resend);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  const mode = loginMode();
  return NextResponse.json({ ok: true, mode, demo: mode === "demo", hasPin: mode === "pin" ? await hasPin(digits) : undefined });
}

/** Lets the login page know how logins work on this server. */
export async function GET() {
  const mode = loginMode();
  return NextResponse.json({ mode, sms: mode === "sms", demo: mode === "demo" });
}
