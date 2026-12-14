import { NextResponse, type NextRequest } from "next/server";
import { allowed } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { GST_RATE, payOn } from "@/lib/server/razorpay";

/** Plan status for the Settings page: paid until when, and past payments. */
export async function GET(req: NextRequest) {
  const a = await allowed(req);
  if ("error" in a) return NextResponse.json({ online: payOn(), gst: GST_RATE, orders: [] });
  const sql = (await db())!;
  const shop = ((await sql`select plan, billing, paid_until from shops where phone = ${a.s.shop}`) as { plan: string; billing: string | null; paid_until: string | null }[])[0];
  const orders = await sql`select order_id, plan, billing, amount, status, payment_id, created_at, paid_at from plan_orders
    where shop = ${a.s.shop} and status <> 'created' order by created_at desc limit 24`;
  return NextResponse.json({ online: payOn(), gst: GST_RATE, ...shop, orders });
}
