import { NextResponse } from "next/server";
import { dbOn, isPlan, upsertShop } from "@/lib/server/db";
import { setSession } from "@/lib/server/session";

/** Prototype OTP: no SMS is sent and the code is fixed. Replace with Firebase Phone Auth or MSG91 for launch. */
const DEMO_OTP = "123456";

export async function POST(req: Request) {
  const { phone, otp, plan } = (await req.json()) as { phone?: string; otp?: string; plan?: string };
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!/^[6-9]\d{9}$/.test(digits)) return NextResponse.json({ error: "Enter a 10-digit Indian mobile number." }, { status: 400 });
  if (otp !== DEMO_OTP) return NextResponse.json({ error: "That code is not right. Check the code and try again." }, { status: 401 });

  let shop: { phone: string; plan: string; isNew: boolean } | null = null;
  if (dbOn()) {
    try { shop = await upsertShop(digits, isPlan(plan) ? plan : "free"); }
    catch { return NextResponse.json({ error: "Could not reach the database. Please try again." }, { status: 503 }); }
  }
  const res = NextResponse.json({ ok: true, db: dbOn(), shop });
  setSession(res, digits);
  return res;
}
