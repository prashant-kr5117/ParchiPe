import { NextResponse, type NextRequest } from "next/server";
import { dbOn, getShop } from "@/lib/server/db";
import { sessionPhone } from "@/lib/server/session";

export async function GET(req: NextRequest) {
  const phone = sessionPhone(req);
  if (!phone) return NextResponse.json({ db: dbOn(), loggedIn: false });
  if (!dbOn()) return NextResponse.json({ db: false, loggedIn: true, phone });
  try {
    const shop = await getShop(phone);
    if (!shop) return NextResponse.json({ db: true, loggedIn: false });
    return NextResponse.json({ db: true, loggedIn: true, phone, plan: shop.plan });
  } catch {
    return NextResponse.json({ db: true, loggedIn: true, phone, error: "db_unreachable" }, { status: 503 });
  }
}
