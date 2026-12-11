import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

/** Signed login cookie: which shop (mobile number) this browser is logged in as. */

export const SESSION_COOKIE = "pp_session";
const DAYS = 30;

function secret() {
  const s = process.env.SESSION_SECRET ?? process.env.ZOHO_COOKIE_SECRET ?? process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "parchipe-dev";
  return createHash("sha256").update("session:" + s).digest();
}

const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function setSession(res: NextResponse, phone: string) {
  const body = Buffer.from(JSON.stringify({ phone, exp: Date.now() + DAYS * 864e5 })).toString("base64url");
  res.cookies.set(SESSION_COOKIE, `${body}.${sign(body)}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
}

export function clearSession(res: NextResponse) {
  res.cookies.delete(SESSION_COOKIE);
}

/** The logged-in shop's mobile number, or null. */
export function sessionPhone(req: NextRequest | Request): string | null {
  const raw = "cookies" in req && typeof (req as NextRequest).cookies?.get === "function"
    ? (req as NextRequest).cookies.get(SESSION_COOKIE)?.value
    : req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(SESSION_COOKIE + "="))?.slice(SESSION_COOKIE.length + 1);
  if (!raw) return null;
  const [body, sig] = raw.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(sign(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { phone, exp } = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { phone: string; exp: number };
    return exp > Date.now() ? phone : null;
  } catch {
    return null;
  }
}
