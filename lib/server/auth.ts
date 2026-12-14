import type { NextRequest } from "next/server";
import { db, dbOn } from "./db";
import { readSession, type Session } from "./session";
import { can, type Can, type Role } from "@/lib/roles";

/**
 * The session from the cookie, checked against the sessions table: a device signed out
 * from Security (or a removed team member) stops working at once.
 */
export async function liveSession(req: NextRequest | Request): Promise<Session | null> {
  const s = readSession(req);
  if (!s) return null;
  if (!dbOn() || !s.sid) return s; // demo mode, or a cookie from before sessions were recorded
  const sql = (await db())!;
  const rows = (await sql`update sessions set last_seen = now()
    where sid = ${s.sid} and revoked_at is null returning role`) as { role: Role }[];
  if (!rows[0]) return null;
  return { ...s, role: rows[0].role };
}

/** Like liveSession, but also checks the role may do this. Returns a reason when it may not. */
export async function allowed(req: NextRequest | Request, what?: Can): Promise<{ s: Session } | { error: string; status: number }> {
  const s = await liveSession(req);
  if (!s) return { error: "Please log in again.", status: 401 };
  if (what && !can(s.role, what)) return { error: `Your role (${s.role}) cannot do this. Ask the shop owner.`, status: 403 };
  return { s };
}

/** Which shop a mobile number logs in to, and as whom. New numbers become the owner of a new shop. */
export async function whoIs(phone: string): Promise<{ shop: string; role: Role; name?: string } | null> {
  const sql = await db();
  if (!sql) return null;
  const own = (await sql`select phone from shops where phone = ${phone}`) as { phone: string }[];
  if (own[0]) return { shop: phone, role: "Owner" };
  const m = (await sql`select shop, role, name from members where phone = ${phone} order by added_at limit 1`) as { shop: string; role: Role; name: string }[];
  return m[0] ?? null;
}
