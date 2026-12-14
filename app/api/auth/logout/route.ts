import { NextResponse } from "next/server";
import { db, dbOn } from "@/lib/server/db";
import { clearSession, readSession } from "@/lib/server/session";

export async function POST(req: Request) {
  const s = readSession(req);
  if (s?.sid && dbOn()) await (await db())!`update sessions set revoked_at = now() where sid = ${s.sid}`.catch(() => null);
  const res = NextResponse.json({ ok: true });
  clearSession(res);
  return res;
}
