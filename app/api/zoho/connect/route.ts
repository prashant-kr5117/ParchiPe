import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNTS, configured, redirectUri } from "@/lib/zoho-server";
import { dbOn, checkFeature } from "@/lib/server/db";
import { sessionPhone } from "@/lib/server/session";

export async function GET(req: NextRequest) {
  if (!configured()) return NextResponse.redirect(new URL("/app/integrations?zoho=not_configured", req.url));
  if (dbOn()) {
    const phone = sessionPhone(req);
    if (!phone) return NextResponse.redirect(new URL("/login", req.url));
    if (await checkFeature(phone, "zoho")) return NextResponse.redirect(new URL("/app/integrations?zoho=upgrade", req.url));
  }
  const state = crypto.randomUUID();
  const u = new URL(`${ACCOUNTS}/oauth/v2/auth`);
  u.search = new URLSearchParams({
    scope: "ZohoBooks.contacts.ALL,ZohoBooks.estimates.ALL,ZohoBooks.settings.READ",
    client_id: process.env.ZOHO_CLIENT_ID!, response_type: "code", access_type: "offline", prompt: "consent",
    redirect_uri: redirectUri(req), state,
  }).toString();
  const res = NextResponse.redirect(u);
  res.cookies.set("pp_zoho_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
