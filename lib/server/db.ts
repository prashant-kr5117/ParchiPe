import { neon } from "@neondatabase/serverless";
import { includes, planById, type Feature, type PlanId } from "@/lib/plans";

/**
 * Postgres (Neon) for shops, their data and their plan.
 * When DATABASE_URL is not set, everything keeps working in demo mode (data in the browser).
 */

const url = () => process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
export const dbOn = () => !!url();

type Sql = ReturnType<typeof neon>;
let client: Sql | null = null;
let schema: Promise<unknown> | null = null;

export async function db(): Promise<Sql | null> {
  const u = url();
  if (!u) return null;
  client ??= neon(u);
  const sql = client;
  schema ??= (async () => {
    await sql`create table if not exists shops (
      phone text primary key,
      plan text not null default 'free',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )`;
    await sql`create table if not exists shop_data (
      phone text primary key references shops(phone) on delete cascade,
      data jsonb not null,
      updated_at timestamptz not null default now()
    )`;
    await sql`create table if not exists plan_changes (
      id bigserial primary key,
      phone text not null references shops(phone) on delete cascade,
      from_plan text, to_plan text not null,
      at timestamptz not null default now()
    )`;
    await sql`create table if not exists usage (
      phone text not null references shops(phone) on delete cascade,
      month text not null,
      ai_reads int not null default 0,
      gstin int not null default 0,
      primary key (phone, month)
    )`;
    await sql`create table if not exists members (
      shop text not null references shops(phone) on delete cascade,
      phone text not null,
      name text not null,
      role text not null,
      added_at timestamptz not null default now(),
      primary key (shop, phone)
    )`;
    await sql`create index if not exists members_phone on members(phone)`;
    await sql`create table if not exists sessions (
      sid text primary key,
      shop text not null references shops(phone) on delete cascade,
      phone text not null,
      role text not null,
      device text, ip text,
      created_at timestamptz not null default now(),
      last_seen timestamptz not null default now(),
      revoked_at timestamptz
    )`;
    await sql`alter table shops add column if not exists paid_until timestamptz`;
    await sql`alter table shops add column if not exists billing text`;
    await sql`create table if not exists plan_orders (
      order_id text primary key,
      shop text not null references shops(phone) on delete cascade,
      plan text not null, billing text not null,
      amount int not null, -- paise, with GST
      status text not null default 'created', -- created | paid | failed
      payment_id text,
      created_at timestamptz not null default now(),
      paid_at timestamptz
    )`;
    await sql`create table if not exists otp_requests (
      id bigserial primary key,
      phone text not null, ip text, kind text not null,
      at timestamptz not null default now()
    )`;
    await sql`create index if not exists otp_requests_phone on otp_requests(phone, at)`;
    await sql`create table if not exists login_pins (
      phone text primary key,
      hash text not null, -- scrypt, "salt:hash"
      set_at timestamptz not null default now()
    )`;
    await sql`create table if not exists login_events (
      id bigserial primary key,
      shop text, phone text not null,
      ok boolean not null,
      device text, ip text,
      at timestamptz not null default now()
    )`;
  })();
  schema.catch(() => { schema = null; });
  await schema;
  return sql;
}

export const PLAN_IDS: PlanId[] = ["free", "basic", "pro", "enterprise"];
export const isPlan = (p: unknown): p is PlanId => typeof p === "string" && (PLAN_IDS as string[]).includes(p);

export async function getShop(phone: string) {
  const sql = await db();
  if (!sql) return null;
  const rows = (await sql`select phone, plan, paid_until from shops where phone = ${phone}`) as { phone: string; plan: PlanId; paid_until: string | null }[];
  const r = rows[0];
  if (!r) return null;
  // a paid plan that ran out acts as Free until it is paid again (the data stays)
  const expired = r.plan !== "free" && r.paid_until !== null && new Date(r.paid_until).getTime() < Date.now();
  return { phone: r.phone, plan: (expired ? "free" : r.plan) as PlanId, paidUntil: r.paid_until, expired };
}

/** Creates the shop on first login. Returns the shop and whether it is new. */
export async function upsertShop(phone: string, plan: PlanId) {
  const sql = (await db())!;
  const ins = (await sql`insert into shops (phone, plan) values (${phone}, ${plan}) on conflict (phone) do nothing returning phone, plan`) as { phone: string; plan: PlanId }[];
  if (ins[0]) return { ...ins[0], isNew: true };
  return { ...(await getShop(phone))!, isNew: false };
}

const month = () => new Date().toISOString().slice(0, 7);

/**
 * Checks a plan feature and counts one use against the monthly limit.
 * Returns null when allowed, or a message for the shop when not.
 */
export async function checkFeature(phone: string, f: Feature | "gstinCount"): Promise<string | null> {
  const sql = await db();
  if (!sql) return null;
  const shop = await getShop(phone);
  if (!shop) return "Please log in again.";
  const plan = planById(shop.plan);
  if (f !== "gstinCount" && !includes(shop.plan, f)) return `This is part of a higher plan than ${plan.name}. See Settings → Plan.`;
  const col = f === "aiReader" ? "ai_reads" : f === "gstinCount" ? "gstin" : null;
  if (!col) return null;
  const limit = col === "ai_reads" ? plan.limits.aiReads : plan.limits.gstin;
  const m = month();
  await sql`insert into usage (phone, month) values (${phone}, ${m}) on conflict do nothing`;
  const rows = (col === "ai_reads"
    ? await sql`update usage set ai_reads = ai_reads + 1 where phone = ${phone} and month = ${m} returning ai_reads as n`
    : await sql`update usage set gstin = gstin + 1 where phone = ${phone} and month = ${m} returning gstin as n`) as { n: number }[];
  if (limit !== null && rows[0].n > limit) {
    return `You have used this month's ${limit} ${col === "ai_reads" ? "AI reads" : "GSTIN lookups"} on the ${plan.name} plan.`;
  }
  return null;
}
