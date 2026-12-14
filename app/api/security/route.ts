import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";

/** Logged-in devices and login history. The owner sees the whole shop; others see only their own. */

export async function GET(req: NextRequest) {
  const a = await allowed(req);
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const sql = (await db())!;
  const owner = a.s.role === "Owner";
  const sessions = owner
    ? await sql`select s.sid, s.phone, s.role, s.device, s.ip, s.created_at, s.last_seen, m.name from sessions s left join members m on m.shop = s.shop and m.phone = s.phone
                where s.shop = ${a.s.shop} and s.revoked_at is null order by s.last_seen desc limit 50`
    : await sql`select sid, phone, role, device, ip, created_at, last_seen from sessions where shop = ${a.s.shop} and phone = ${a.s.user} and revoked_at is null order by last_seen desc limit 20`;
  const events = owner
    ? await sql`select phone, ok, device, ip, at from login_events where shop = ${a.s.shop} or (shop is null and phone = ${a.s.shop}) order by at desc limit 30`
    : await sql`select phone, ok, device, ip, at from login_events where phone = ${a.s.user} order by at desc limit 15`;
  return NextResponse.json({ me: a.s.sid ?? null, user: a.s.user, role: a.s.role, sessions, events });
}

/** { action: "revoke", sid } signs out one device; { action: "others" } signs out every device but this one. */
export async function POST(req: NextRequest) {
  const a = await allowed(req);
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const { action, sid } = (await req.json()) as { action?: string; sid?: string };
  const sql = (await db())!;
  const owner = a.s.role === "Owner";
  if (action === "revoke" && sid) {
    if (owner) await sql`update sessions set revoked_at = now() where sid = ${sid} and shop = ${a.s.shop}`;
    else await sql`update sessions set revoked_at = now() where sid = ${sid} and shop = ${a.s.shop} and phone = ${a.s.user}`;
  } else if (action === "others") {
    const keep = a.s.sid ?? "";
    if (owner) await sql`update sessions set revoked_at = now() where shop = ${a.s.shop} and sid <> ${keep} and revoked_at is null`;
    else await sql`update sessions set revoked_at = now() where shop = ${a.s.shop} and phone = ${a.s.user} and sid <> ${keep} and revoked_at is null`;
  } else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
