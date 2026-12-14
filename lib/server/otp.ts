import { db, dbOn } from "./db";

/**
 * Login codes by SMS through MSG91 (docs.msg91.com/otp).
 * Needs MSG91_AUTH_KEY and MSG91_OTP_TEMPLATE_ID (a DLT-approved template with ##OTP##).
 * Without them the prototype code 123456 works, but only while ALLOW_DEMO_OTP is not "0".
 */

const BASE = "https://control.msg91.com/api/v5/otp";
export const DEMO_OTP = "123456";

export const smsOn = () => !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_OTP_TEMPLATE_ID);
/** With a database but no SMS (the live site before MSG91 is set up), logins use a 6-digit PIN instead. */
export const pinMode = () => !smsOn() && dbOn();
/** The shared demo code: only without a database (local demo), never on the live site. */
export const demoAllowed = () => !smsOn() && !dbOn() && process.env.ALLOW_DEMO_OTP !== "0";
export type LoginMode = "sms" | "pin" | "demo" | "off";
export const loginMode = (): LoginMode => (smsOn() ? "sms" : pinMode() ? "pin" : demoAllowed() ? "demo" : "off");

type R = { ok: true } | { ok: false; error: string; status: number };

async function call(url: string, init: RequestInit): Promise<{ type?: string; message?: string }> {
  const r = await fetch(url, { ...init, headers: { authkey: process.env.MSG91_AUTH_KEY!, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(10_000) });
  const j = (await r.json().catch(() => ({}))) as { type?: string; message?: string };
  if (r.status === 401) return { type: "error", message: "SMS service key is wrong" };
  return j;
}

/** Limits: 3 codes per number per 10 minutes, 10 per IP per hour. */
async function limited(phone: string, ip: string | null): Promise<string | null> {
  const sql = await db();
  if (!sql) return null;
  const byPhone = ((await sql`select count(*)::int as n from otp_requests where phone = ${phone} and at > now() - interval '10 minutes'`) as { n: number }[])[0].n;
  if (byPhone >= 3) return "Too many codes asked for this number. Wait 10 minutes and try again.";
  if (ip) {
    const byIp = ((await sql`select count(*)::int as n from otp_requests where ip = ${ip} and at > now() - interval '1 hour'`) as { n: number }[])[0].n;
    if (byIp >= 10) return "Too many codes asked from this network. Try again in an hour.";
  }
  await sql`insert into otp_requests (phone, ip, kind) values (${phone}, ${ip}, 'send')`;
  return null;
}

export async function sendOtp(phone: string, ip: string | null, resend = false): Promise<R> {
  const no = await limited(phone, ip);
  if (no) return { ok: false, error: no, status: 429 };
  if (!smsOn()) return pinMode() || demoAllowed() ? { ok: true } : { ok: false, error: "Login by SMS is not set up yet.", status: 503 };
  try {
    const j = resend
      ? await call(`${BASE}/retry?retrytype=text&mobile=91${phone}&authkey=${encodeURIComponent(process.env.MSG91_AUTH_KEY!)}`, { method: "GET" })
      : await call(`${BASE}?template_id=${encodeURIComponent(process.env.MSG91_OTP_TEMPLATE_ID!)}&mobile=91${phone}&otp_length=6&otp_expiry=10&realTimeResponse=1`,
          { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    if (j.type === "success") return { ok: true };
    // "Max Retry Attempted" etc: send a fresh code instead of a resend
    if (resend) return sendOtp(phone, null, false);
    return { ok: false, error: "Could not send the SMS. Check the number and try again.", status: 502 };
  } catch {
    return { ok: false, error: "SMS service did not answer. Please try again.", status: 502 };
  }
}

/** Wrong codes or PINs: 5 per number per 10 minutes, then the number must wait. */
export async function tooManyWrong(phone: string) {
  const sql = await db();
  if (!sql) return false;
  const bad = ((await sql`select count(*)::int as n from login_events where phone = ${phone} and ok = false and at > now() - interval '10 minutes'`) as { n: number }[])[0].n;
  return bad >= 5;
}

/** Wrong codes are limited to 5 per number per 10 minutes, then the number must wait. */
export async function verifyOtp(phone: string, otp: string): Promise<R> {
  const sql = await db();
  if (sql) {
    const bad = ((await sql`select count(*)::int as n from login_events where phone = ${phone} and ok = false and at > now() - interval '10 minutes'`) as { n: number }[])[0].n;
    if (bad >= 5) return { ok: false, error: "Too many wrong codes. Wait 10 minutes and ask for a new code.", status: 429 };
  }
  if (!smsOn()) {
    if (!demoAllowed()) return { ok: false, error: "Login by SMS is not set up yet.", status: 503 };
    return otp === DEMO_OTP ? { ok: true } : { ok: false, error: "That code is not right. Check the code and try again.", status: 401 };
  }
  try {
    const j = await call(`${BASE}/verify?otp=${encodeURIComponent(otp)}&mobile=91${phone}`, { method: "GET" });
    if (j.type === "success") return { ok: true };
    const m = (j.message ?? "").toLowerCase();
    if (m.includes("expired")) return { ok: false, error: "This code has expired. Tap Resend code.", status: 401 };
    if (m.includes("already verified")) return { ok: false, error: "This code was already used. Tap Resend code.", status: 401 };
    return { ok: false, error: "That code is not right. Check the code and try again.", status: 401 };
  } catch {
    return { ok: false, error: "SMS service did not answer. Please try again.", status: 502 };
  }
}
