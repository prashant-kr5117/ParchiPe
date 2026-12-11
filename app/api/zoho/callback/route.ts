import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, redirectUri, safeAccounts, safeApi, seal, token } from "@/lib/zoho-server";

type Org = { organization_id: string; name: string; is_default_org?: boolean; country_code?: string; is_gst_india_version?: boolean };

export async function GET(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`/app/integrations?zoho=${q}`, req.url));
  const q = req.nextUrl.searchParams;
  const code = q.get("code");
  const state = q.get("state");
  if (q.get("error")) return back("denied");
  if (!code || !state || state !== req.cookies.get("pp_zoho_state")?.value) return back("denied");
  try {
    // the shop's own Zoho data centre (zoho.in, zoho.com, zoho.eu, zoho.com.au…)
    const accounts = safeAccounts(q.get("accounts-server"));
    const t = await token({ grant_type: "authorization_code", code, redirect_uri: redirectUri(req) }, accounts);
    if (!t.refresh_token) return back("no_refresh");
    const api = safeApi(t.api_domain);
    const orgs = await fetch(`${api}/books/v3/organizations`, {
      headers: { Authorization: `Zoho-oauthtoken ${t.access_token}` }, cache: "no-store",
    }).then((r) => r.json()) as { organizations?: Org[] };
    const list = orgs.organizations ?? [];
    // prefer an Indian GST organisation, then the default one
    const org = list.find((o) => o.is_gst_india_version && o.is_default_org) ?? list.find((o) => o.is_gst_india_version) ?? list.find((o) => o.is_default_org) ?? list[0];
    if (!org) return back("no_org");
    const india = !!org.is_gst_india_version || org.country_code === "IN";
    const res = back(india ? "connected" : "connected_not_india");
    res.cookies.set(COOKIE, seal({ refresh: t.refresh_token, orgId: org.organization_id, orgName: org.name, accounts, api, india }), {
      httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 180, path: "/",
    });
    res.cookies.delete("pp_zoho_state");
    return res;
  } catch {
    return back("error");
  }
}
