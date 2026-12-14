import { NextResponse } from "next/server";
import { db, dbOn, isPlan, upsertShop } from "@/lib/server/db";
import { whoIs } from "@/lib/server/auth";
import { pinMode, tooManyWrong, verifyOtp } from "@/lib/server/otp";
import { checkPin, hasPin, pinProblem, setPin } from "@/lib/server/pin";
import { clientIp, deviceName, newSid, setSession } from "@/lib/server/session";


export async function POST(req: Request) {
  const { phone, otp, pin, newPin, plan } = (await req.json()) as { phone?: string; otp?: string; pin?: string; newPin?: string; plan?: string };
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!/^[6-9]\d{9}$/.test(digits)) return NextResponse.json({ error: "Enter a 10-digit Indian mobile number." }, { status: 400 });
  const device = deviceName(req), ip = clientIp(req);

  let pinToSet: string | null = null;
  let v: { ok: true } | { ok: false; error: string; status: number };
  if (pinMode()) {
    // no SMS yet: the number's own PIN stands in for the code
    if (await tooManyWrong(digits)) v = { ok: false, error: "Too many wrong PINs. Wait 10 minutes and try again.", status: 429 };
    else if (await hasPin(digits)) v = (await checkPin(digits, pin ?? "")) ? { ok: true } : { ok: false, error: "That PIN is not right.", status: 401 };
    else {
      const bad = pinProblem(newPin ?? "");
      if (bad) return NextResponse.json({ error: bad, needPin: true }, { status: 400 });
      pinToSet = newPin!;
      v = { ok: true };
    }
  } else {
    if (!/^\d{4,9}$/.test(otp ?? "")) return NextResponse.json({ error: "Enter the code from the SMS." }, { status: 400 });
    v = await verifyOtp(digits, otp!);
  }
  if (!v.ok) {
    if (v.status === 401 && dbOn()) await (await db())!`insert into login_events (phone, ok, device, ip) values (${digits}, false, ${device}, ${ip})`.catch(() => null);
    return NextResponse.json({ error: v.error }, { status: v.status });
  }

  if (!dbOn()) {
    const res = NextResponse.json({ ok: true, db: false, shop: null });
    setSession(res, { shop: digits, user: digits, role: "Owner" });
    return res;
  }

  try {
    const sql = (await db())!;
    let who = await whoIs(digits);
    let isNew = false;
    let shopPlan: string | undefined;
    if (!who) {
      const shop = await upsertShop(digits, isPlan(plan) ? plan : "free");
      who = { shop: digits, role: "Owner" };
      isNew = shop.isNew;
      shopPlan = shop.plan;
    }
    if (pinToSet) await setPin(digits, pinToSet);
    const sid = newSid();
    await sql`insert into sessions (sid, shop, phone, role, device, ip) values (${sid}, ${who.shop}, ${digits}, ${who.role}, ${device}, ${ip})`;
    await sql`insert into login_events (shop, phone, ok, device, ip) values (${who.shop}, ${digits}, true, ${device}, ${ip})`;
    const res = NextResponse.json({ ok: true, db: true, shop: { phone: who.shop, plan: shopPlan, isNew }, role: who.role });
    setSession(res, { shop: who.shop, user: digits, role: who.role, sid });
    return res;
  } catch {
    return NextResponse.json({ error: "Could not reach the database. Please try again." }, { status: 503 });
  }
}
