import { NextResponse, type NextRequest } from "next/server";
import { allowed } from "@/lib/server/auth";
import { createOrder, payOn, type Billing } from "@/lib/server/razorpay";
import { isPlan } from "@/lib/server/db";

/** Starts a plan payment: { plan, billing } → Razorpay order for the checkout. Owner only. */
export async function POST(req: NextRequest) {
  if (!payOn()) return NextResponse.json({ error: "Online payment is not set up yet." }, { status: 503 });
  const a = await allowed(req, "plan");
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const { plan, billing } = (await req.json().catch(() => ({}))) as { plan?: string; billing?: Billing };
  if (!isPlan(plan) || plan === "free") return NextResponse.json({ error: "Choose a paid plan." }, { status: 400 });
  try {
    const o = await createOrder(a.s.shop, plan, billing === "yearly" ? "yearly" : "monthly");
    return NextResponse.json({ ...o, phone: a.s.user });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
