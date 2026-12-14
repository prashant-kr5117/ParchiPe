import { STATES, validateGstin } from "@/lib/gst";
import { dbOn, checkFeature } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";

/**
 * GSTIN lookup. Checks the GSTIN's format and check digit here, then asks a GST data provider for the
 * registered details. Set GST_LOOKUP_URL (with {gstin} in it) and GST_LOOKUP_KEY to use a provider.
 * Without them it answers in demo mode, so the prototype still works.
 */

type Addr = { bno?: string; flno?: string; bnm?: string; st?: string; loc?: string; dst?: string; stcd?: string; pncd?: string };

const DEMO: Record<string, { legalName: string; tradeName: string; address: string }> = {
  "09": { legalName: "Agarwal Traders Private Limited", tradeName: "Agarwal Wholesale Mart", address: "Shop 14, Naya Ganj Market, Ghaziabad 201001" },
  "07": { legalName: "Sharma Retail LLP", tradeName: "Sharma Kirana Store", address: "Lajpat Nagar II, New Delhi 110024" },
  "06": { legalName: "Gupta Enterprises", tradeName: "Gupta Provision Store", address: "Sector 14 Market, Gurugram 122001" },
  "27": { legalName: "Patil Distributors", tradeName: "Patil General Stores", address: "Shivaji Nagar, Pune 411005" },
};

export async function GET(req: Request, ctx: { params: Promise<{ gstin: string }> }) {
  const gstin = (await ctx.params).gstin.toUpperCase();
  const v = validateGstin(gstin);
  if (!v.ok || !gstin) return Response.json({ error: v.message || "Enter a GSTIN" }, { status: 400 });
  const stateCode = v.stateCode!;
  if (dbOn()) {
    const a = await allowed(req);
    if ("error" in a) return Response.json({ error: a.error }, { status: a.status });
    const phone = a.s.shop;
    const no = await checkFeature(phone, "gstinCount");
    if (no) return Response.json({ error: no, upgrade: true }, { status: 429 });
  }
  const base = { gstin, stateCode, state: STATES[stateCode], pan: gstin.slice(2, 12) };

  const url = process.env.GST_LOOKUP_URL;
  if (url) {
    try {
      const r = await fetch(url.replace("{gstin}", gstin), {
        headers: process.env.GST_LOOKUP_KEY ? { Authorization: `Bearer ${process.env.GST_LOOKUP_KEY}`, "x-api-key": process.env.GST_LOOKUP_KEY } : {},
        cache: "no-store",
      });
      if (!r.ok) return Response.json({ error: `GST provider answered ${r.status}` }, { status: 502 });
      const j = await r.json();
      const d = j.data ?? j.taxpayerInfo ?? j;
      const a: Addr = d.pradr?.addr ?? {};
      const address = [a.bno, a.flno, a.bnm, a.st, a.loc, a.dst, a.pncd].filter(Boolean).join(", ");
      return Response.json({
        ...base, source: "live",
        legalName: d.lgnm ?? d.legalName ?? "", tradeName: d.tradeNam ?? d.tradeName ?? "",
        status: d.sts ?? d.status ?? "", registeredOn: d.rgdt ?? "", type: d.dty ?? d.ctb ?? "", address,
      });
    } catch {
      return Response.json({ error: "Could not reach the GST provider" }, { status: 502 });
    }
  }

  const demo = DEMO[stateCode] ?? { legalName: `Demo Business ${gstin.slice(2, 7)}`, tradeName: `Demo Store ${gstin.slice(2, 7)}`, address: `${STATES[stateCode]}` };
  return Response.json({ ...base, source: "demo", ...demo, status: "Active", registeredOn: "01/07/2017", type: "Regular" });
}
