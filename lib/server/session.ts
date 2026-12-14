import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import type { Role } from "@/lib/roles";

/**
 * Signed login cookie: which shop this browser works in, who logged in, their role, and the session id.
 * The session id points at a row in the sessions table, so a device can be signed out from another one.
 */

export const SESSION_COOKIE = "pp_session";
const DAYS = 30;

export interface Session {
  shop: string; // shop owner's mobile: the shop's id
  user: string; // mobile of the person logged in
  role: Role;
  sid?: string; // missing on cookies made before sessions were recorded
}

function secret() {
  const s = process.env.SESSION_SECRET ?? process.env.ZOHO_COOKIE_SECRET ?? process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "parchipe-dev";
  return createHash("sha256").update("session:" + s).digest();
}

const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export const newSid = () => randomBytes(16).toString("base64url");

export function setSession(res: NextResponse, s: Session) {
  const body = Buffer.from(JSON.stringify({ ...s, phone: s.shop, exp: Date.now() + DAYS * 864e5 })).toString("base64url");
  res.cookies.set(SESSION_COOKIE, `${body}.${sign(body)}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
}

export function clearSession(res: NextResponse) {
  res.cookies.delete(SESSION_COOKIE);
}

/** Reads and checks the cookie signature. Does not look at the database (see liveSession in auth.ts). */
export function readSession(req: NextRequest | Request): Session | null {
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
    const j = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { phone: string; shop?: string; user?: string; role?: Role; sid?: string; exp: number };
    if (!(j.exp > Date.now())) return null;
    return { shop: j.shop ?? j.phone, user: j.user ?? j.phone, role: j.role ?? "Owner", sid: j.sid };
  } catch {
    return null;
  }
}

/** The logged-in shop's id (owner's mobile number), or null. */
export function sessionPhone(req: NextRequest | Request): string | null {
  return readSession(req)?.shop ?? null;
}

export function deviceName(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "Device";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${br} on ${os}`;
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
}
