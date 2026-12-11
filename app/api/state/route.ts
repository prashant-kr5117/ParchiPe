import { NextResponse, type NextRequest } from "next/server";
import { db, getShop } from "@/lib/server/db";
import { sessionPhone } from "@/lib/server/session";

/** The shop's whole workspace (items, customers, parchis, bills), saved as one JSON document per shop. */

export async function GET(req: NextRequest) {
  const phone = sessionPhone(req);
  const sql = await db();
  if (!phone || !sql) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const rows = (await sql`select data, updated_at from shop_data where phone = ${phone}`) as { data: unknown; updated_at: string }[];
  return NextResponse.json({ data: rows[0]?.data ?? null, updatedAt: rows[0]?.updated_at ?? null });
}

export async function PUT(req: NextRequest) {
  const phone = sessionPhone(req);
  const sql = await db();
  if (!phone || !sql) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  if (!(await getShop(phone))) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const body = await req.text();
  if (body.length > 4_000_000) return NextResponse.json({ error: "Workspace too large" }, { status: 413 });
  let data: { business?: Record<string, unknown> };
  try { data = JSON.parse(body).data; } catch { return NextResponse.json({ error: "Bad data" }, { status: 400 }); }
  if (!data || typeof data !== "object") return NextResponse.json({ error: "Bad data" }, { status: 400 });
  if (data.business) delete data.business.plan; // the plan lives in the shops table only
  await sql`insert into shop_data (phone, data) values (${phone}, ${JSON.stringify(data)}::jsonb)
            on conflict (phone) do update set data = excluded.data, updated_at = now()`;
  return NextResponse.json({ ok: true });
}
