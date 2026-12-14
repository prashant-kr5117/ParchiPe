import { NextResponse, type NextRequest } from "next/server";
import { db, getShop, isPlan } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";
import { payOn } from "@/lib/server/razorpay";

/** Change plan. Prototype: no payment is taken. With payments, this runs after Razorpay confirms. */
export async function POST(req: NextRequest) {
  const sql = await db();
  if (!sql) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const a = await allowed(req, "plan");
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const phone = a.s.shop;
  const { plan } = (await req.json()) as { plan?: string };
  if (!isPlan(plan)) return NextResponse.json({ error: "Unknown plan" }, { status: 400 });
  // with payments switched on, paid plans are bought through /api/billing/order; only Free is a direct switch
  if (payOn() && plan !== "free") return NextResponse.json({ error: "Pay to move to this plan.", pay: true }, { status: 402 });
  const shop = await getShop(phone);
  if (!shop) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  if (shop.plan !== plan) {
    await sql`update shops set plan = ${plan}, updated_at = now(), paid_until = case when ${plan} = 'free' then null else paid_until end where phone = ${phone}`;
    await sql`insert into plan_changes (phone, from_plan, to_plan) values (${phone}, ${shop.plan}, ${plan})`;
  }
  return NextResponse.json({ plan });
}
