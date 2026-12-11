import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Zoho Books (India data centre) helpers for the route handlers.
 * The refresh token is kept in an encrypted, httpOnly cookie for this prototype.
 * In production it moves to the database, one per business.
 */

export const ACCOUNTS = process.env.ZOHO_ACCOUNTS_URL ?? "https://accounts.zoho.in";
export const API = process.env.ZOHO_API_URL ?? "https://www.zohoapis.in";
export const COOKIE = "pp_zoho";

export const configured = () => !!(process.env.ZOHO_CLIENT_ID && process.env.ZOHO_CLIENT_SECRET);

export function redirectUri(req: NextRequest) {
  return process.env.ZOHO_REDIRECT_URI ?? `${req.nextUrl.origin}/api/zoho/callback`;
}

function key() {
  return createHash("sha256").update(process.env.ZOHO_COOKIE_SECRET ?? process.env.ZOHO_CLIENT_SECRET ?? "dev").digest();
}

export interface ZohoSession { refresh: string; orgId: string; orgName: string }

export function seal(s: ZohoSession) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(s), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

export function open(req: NextRequest): ZohoSession | null {
  const v = req.cookies.get(COOKIE)?.value;
  if (!v) return null;
  try {
    const b = Buffer.from(v, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
  } catch {
    return null;
  }
}

export async function token(body: Record<string, string>) {
  const r = await fetch(`${ACCOUNTS}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.ZOHO_CLIENT_ID!, client_secret: process.env.ZOHO_CLIENT_SECRET!, ...body }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(j.error ?? "Zoho sign-in failed");
  return j as { access_token: string; refresh_token?: string };
}

export async function books<T = Record<string, unknown>>(access: string, path: string, orgId: string, init?: RequestInit): Promise<T> {
  const sep = path.includes("?") ? "&" : "?";
  const r = await fetch(`${API}/books/v3${path}${sep}organization_id=${orgId}`, {
    ...init,
    headers: { Authorization: `Zoho-oauthtoken ${access}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const j = await r.json();
  if (j.code !== 0) throw new Error(j.message ?? `Zoho Books error ${r.status}`);
  return j as T;
}
