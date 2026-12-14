import { NextResponse, type NextRequest } from "next/server";
import { allowed } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { checkoutSignatureOk, markPaid, payOn } from "@/lib/server/razorpay";

/** Called by the checkout after payment. Checks Razorpay's signature before changing the plan. */
export async function POST(req: NextRequest) {
  if (!payOn()) return NextResponse.json({ error: "Online payment is not set up yet." }, { status: 503 });
  const a = await allowed(req, "plan");
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: sig } = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (!o || !p || !sig || !checkoutSignatureOk(o, p, sig)) return NextResponse.json({ error: "Payment could not be confirmed." }, { status: 400 });
  const sql = (await db())!;
  const mine = (await sql`select 1 from plan_orders where order_id = ${o} and shop = ${a.s.shop}`) as unknown[];
  if (!mine.length) return NextResponse.json({ error: "This payment is for another shop." }, { status: 403 });
  await markPaid(o, p);
  const shop = ((await sql`select plan, paid_until from shops where phone = ${a.s.shop}`) as { plan: string; paid_until: string }[])[0];
  return NextResponse.json({ ok: true, plan: shop.plan, paidUntil: shop.paid_until });
}
