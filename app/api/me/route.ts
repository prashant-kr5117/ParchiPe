import { NextResponse, type NextRequest } from "next/server";
import { db, dbOn, getShop } from "@/lib/server/db";
import { liveSession } from "@/lib/server/auth";

export async function GET(req: NextRequest) {
  try {
    const s = await liveSession(req);
    if (!s) return NextResponse.json({ db: dbOn(), loggedIn: false });
    if (!dbOn()) return NextResponse.json({ db: false, loggedIn: true, phone: s.shop, user: s.user, role: s.role });
    const shop = await getShop(s.shop);
    if (!shop) return NextResponse.json({ db: true, loggedIn: false });
    let name: string | undefined;
    if (s.user !== s.shop) name = ((await (await db())!`select name from members where shop = ${s.shop} and phone = ${s.user}`) as { name: string }[])[0]?.name;
    return NextResponse.json({ db: true, loggedIn: true, phone: s.shop, user: s.user, role: s.role, name, plan: shop.plan });
  } catch {
    return NextResponse.json({ db: true, loggedIn: true, error: "db_unreachable" }, { status: 503 });
  }
}
