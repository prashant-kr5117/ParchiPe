import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, configured, open } from "@/lib/zoho-server";

export async function GET(req: NextRequest) {
  const s = open(req);
  return NextResponse.json({ configured: configured(), connected: !!s, orgName: s?.orgName ?? null, india: s ? s.india !== false : null });
}

export async function DELETE() {
  const res = NextResponse.json({ connected: false });
  res.cookies.delete(COOKIE);
  return res;
}
