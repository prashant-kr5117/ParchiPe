import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, redirectUri, seal, token } from "@/lib/zoho-server";

export async function GET(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`/app/integrations?zoho=${q}`, req.url));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("pp_zoho_state")?.value) return back("denied");
  try {
    const t = await token({ grant_type: "authorization_code", code, redirect_uri: redirectUri(req) });
    if (!t.refresh_token) return back("no_refresh");
    const orgs = await fetch(`${process.env.ZOHO_API_URL ?? "https://www.zohoapis.in"}/books/v3/organizations`, {
      headers: { Authorization: `Zoho-oauthtoken ${t.access_token}` }, cache: "no-store",
    }).then((r) => r.json()) as { organizations?: { organization_id: string; name: string; is_default_org?: boolean }[] };
    const org = orgs.organizations?.find((o) => o.is_default_org) ?? orgs.organizations?.[0];
    if (!org) return back("no_org");
    const res = back("connected");
    res.cookies.set(COOKIE, seal({ refresh: t.refresh_token, orgId: org.organization_id, orgName: org.name }), {
      httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 180, path: "/",
    });
    res.cookies.delete("pp_zoho_state");
    return res;
  } catch {
    return back("error");
  }
}
