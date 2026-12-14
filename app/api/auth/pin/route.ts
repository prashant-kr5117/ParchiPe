import { NextResponse, type NextRequest } from "next/server";
import { allowed } from "@/lib/server/auth";
import { pinMode, tooManyWrong } from "@/lib/server/otp";
import { checkPin, hasPin, pinProblem, setPin } from "@/lib/server/pin";
import { db } from "@/lib/server/db";

/** Whether this server logs in with PINs (no SMS yet), and whether you have one. */
export async function GET(req: NextRequest) {
  const a = await allowed(req);
  if ("error" in a) return NextResponse.json({ pinMode: pinMode() });
  return NextResponse.json({ pinMode: pinMode(), hasPin: pinMode() ? await hasPin(a.s.user) : false });
}

/** Change your own login PIN: { current, next }. */
export async function POST(req: NextRequest) {
  if (!pinMode()) return NextResponse.json({ error: "Logins use SMS codes, so there is no PIN to change." }, { status: 400 });
  const a = await allowed(req);
  if ("error" in a) return NextResponse.json({ error: a.error }, { status: a.status });
  const { current, next } = (await req.json().catch(() => ({}))) as { current?: string; next?: string };
  const phone = a.s.user;
  if (await tooManyWrong(phone)) return NextResponse.json({ error: "Too many wrong PINs. Wait 10 minutes." }, { status: 429 });
  if ((await hasPin(phone)) && !(await checkPin(phone, current ?? ""))) {
    await (await db())!`insert into login_events (shop, phone, ok, device, ip) values (${a.s.shop}, ${phone}, false, 'PIN change', null)`;
    return NextResponse.json({ error: "Your current PIN is not right." }, { status: 401 });
  }
  const bad = pinProblem(next ?? "");
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  await setPin(phone, next!);
  return NextResponse.json({ ok: true });
}
