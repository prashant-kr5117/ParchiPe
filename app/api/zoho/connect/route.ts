import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNTS, configured, redirectUri } from "@/lib/zoho-server";
import { dbOn, checkFeature } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";

export async function GET(req: NextRequest) {
  if (!configured()) return NextResponse.redirect(new URL("/app/integrations?zoho=not_configured", req.url));
  if (dbOn()) {
    const a = await allowed(req, "settings");
    if ("error" in a) return NextResponse.redirect(new URL(a.status === 401 ? "/login" : "/app/integrations?zoho=role", req.url));
    if (await checkFeature(a.s.shop, "zoho")) return NextResponse.redirect(new URL("/app/integrations?zoho=upgrade", req.url));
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
