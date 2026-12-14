import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { markPaid, webhookSignatureOk } from "@/lib/server/razorpay";

/**
 * Razorpay webhook (Dashboard → Webhooks → this URL, events: order.paid, payment.failed).
 * Catches payments where the shop closed the page before the checkout finished.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!webhookSignatureOk(raw, req.headers.get("x-razorpay-signature") ?? "")) return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  const ev = JSON.parse(raw) as { event: string; payload?: { payment?: { entity?: { id: string; order_id: string; error_description?: string } } } };
  const pay = ev.payload?.payment?.entity;
  if (!pay?.order_id) return NextResponse.json({ ok: true });
  if (ev.event === "order.paid" || ev.event === "payment.captured") await markPaid(pay.order_id, pay.id);
  else if (ev.event === "payment.failed") {
    const sql = await db();
    if (sql) await sql`update plan_orders set status = 'failed', payment_id = ${pay.id} where order_id = ${pay.order_id} and status = 'created'`;
  }
  return NextResponse.json({ ok: true });
}
