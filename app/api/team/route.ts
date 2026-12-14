import { NextResponse, type NextRequest } from "next/server";
import { db, getShop } from "@/lib/server/db";
import { planById } from "@/lib/plans";
import { allowed } from "@/lib/server/auth";
import type { Role } from "@/lib/roles";

/** The shop's team: people who can log in to this shop with their own mobile number. */

const ROLES: Role[] = ["Manager", "Staff", "Accountant"];

export async function GET(req: NextRequest) {
  const a = await allowed(req);
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const sql = (await db())!;
  const rows = await sql`select phone, name, role, added_at from members where shop = ${a.s.shop} order by added_at`;
  return NextResponse.json({ owner: a.s.shop, members: rows });
}

export async function POST(req: NextRequest) {
  const a = await allowed(req, "team");
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const { phone, name, role } = (await req.json()) as { phone?: string; name?: string; role?: Role };
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) return NextResponse.json({ error: "Enter a 10-digit mobile number." }, { status: 400 });
  if (!name?.trim()) return NextResponse.json({ error: "Enter a name." }, { status: 400 });
  if (!role || !ROLES.includes(role)) return NextResponse.json({ error: "Choose a role." }, { status: 400 });
  if (digits === a.s.shop) return NextResponse.json({ error: "That is the owner's number." }, { status: 400 });
  const sql = (await db())!;
  const shop = await getShop(a.s.shop);
  const limit = planById(shop?.plan).limits.users;
  const count = ((await sql`select count(*)::int as n from members where shop = ${a.s.shop} and phone <> ${digits}`) as { n: number }[])[0].n + 1;
  if (limit !== null && count >= limit) return NextResponse.json({ error: `Your plan allows ${limit} users. Change plan to add more.` }, { status: 402 });
  const own = (await sql`select 1 from shops where phone = ${digits}`) as unknown[];
  if (own.length) return NextResponse.json({ error: "This number already has its own ParchiPe shop." }, { status: 409 });
  await sql`insert into members (shop, phone, name, role) values (${a.s.shop}, ${digits}, ${name.trim()}, ${role})
            on conflict (shop, phone) do update set name = excluded.name, role = excluded.role`;
  // a role change applies at once on devices already logged in
  await sql`update sessions set role = ${role} where shop = ${a.s.shop} and phone = ${digits} and revoked_at is null`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const a = await allowed(req, "team");
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const phone = new URL(req.url).searchParams.get("phone") ?? "";
  const sql = (await db())!;
  await sql`delete from members where shop = ${a.s.shop} and phone = ${phone}`;
  await sql`update sessions set revoked_at = now() where shop = ${a.s.shop} and phone = ${phone} and revoked_at is null`;
  // a removed member who belongs to no other shop also loses their PIN, so adding them again lets them choose a new one
  const still = (await sql`select 1 from members where phone = ${phone} union select 1 from shops where phone = ${phone}`) as unknown[];
  if (!still.length) await sql`delete from login_pins where phone = ${phone}`;
  return NextResponse.json({ ok: true });
}
