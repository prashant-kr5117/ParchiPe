import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { planById, type PlanId } from "@/lib/plans";

/**
 * Plan payments through Razorpay (Orders API + Standard Checkout).
 * Needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET; RAZORPAY_WEBHOOK_SECRET for the webhook.
 * Use rzp_test_ keys until the Razorpay account is activated.
 */

export const payOn = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const GST_RATE = 18; // plan prices are before GST

export type Billing = "monthly" | "yearly";

/** Price in paise including GST, or null when the plan cannot be bought online. */
export function priceOf(plan: PlanId, billing: Billing) {
  const p = planById(plan);
  const base = billing === "yearly" ? p.yearly : p.monthly;
  if (!base || p.priceNote) return null; // custom-quote plans are not bought online
  return Math.round(base * (1 + GST_RATE / 100) * 100);
}

const auth = () => "Basic " + Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");

export async function createOrder(shop: string, plan: PlanId, billing: Billing) {
  const amount = priceOf(plan, billing);
  if (amount === null) throw new Error("This plan cannot be bought online. Please talk to us.");
  const receipt = `pp_${shop.slice(-4)}_${Date.now().toString(36)}`;
  const r = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: JSON.stringify({ amount, currency: "INR", receipt, notes: { shop, plan, billing } }),
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await r.json()) as { id?: string; error?: { description?: string } };
  if (!r.ok || !j.id) throw new Error(j.error?.description ?? "Could not start the payment.");
  const sql = (await db())!;
  await sql`insert into plan_orders (order_id, shop, plan, billing, amount) values (${j.id}, ${shop}, ${plan}, ${billing}, ${amount})`;
  return { orderId: j.id, amount, keyId: process.env.RAZORPAY_KEY_ID! };
}

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Checkout success: signature = HMAC-SHA256(order_id + "|" + payment_id, key secret). */
export function checkoutSignatureOk(orderId: string, paymentId: string, signature: string) {
  const want = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest("hex");
  return same(want, signature);
}

/** Webhook: X-Razorpay-Signature = HMAC-SHA256(raw body, webhook secret). */
export function webhookSignatureOk(raw: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  return same(createHmac("sha256", secret).update(raw).digest("hex"), signature);
}

/**
 * Marks an order paid and moves the shop to its plan. Safe to call twice (checkout and webhook both call it).
 * Paying early adds the time on top of what is left.
 */
export async function markPaid(orderId: string, paymentId: string) {
  const sql = (await db())!;
  const rows = (await sql`update plan_orders set status = 'paid', payment_id = ${paymentId}, paid_at = now()
    where order_id = ${orderId} and status <> 'paid' returning shop, plan, billing`) as { shop: string; plan: PlanId; billing: Billing }[];
  const o = rows[0];
  if (!o) return false; // unknown or already counted
  const step = o.billing === "yearly" ? "1 year" : "1 month";
  const before = ((await sql`select plan from shops where phone = ${o.shop}`) as { plan: string }[])[0]?.plan;
  await sql`update shops set plan = ${o.plan}, billing = ${o.billing}, updated_at = now(),
    paid_until = (case when plan = ${o.plan} and paid_until > now() then paid_until else now() end) + ${step}::interval
    where phone = ${o.shop}`;
  if (before !== o.plan) await sql`insert into plan_changes (phone, from_plan, to_plan) values (${o.shop}, ${before}, ${o.plan})`;
  return true;
}
