import { NextResponse, type NextRequest } from "next/server";
import { dbOn, checkFeature } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";
import { books as call, open, safeAccounts, safeApi, token } from "@/lib/zoho-server";

interface Payload {
  number: string; date: string; interstate: boolean;
  customer: { name: string; gstin?: string };
  lines: { name: string; hsn: string; qty: number; rate: number; gst: number }[];
}

type Tax = { tax_id: string; tax_name: string; tax_percentage: number; tax_type: string };

export async function POST(req: NextRequest) {

  if (dbOn()) {
    const a = await allowed(req, "edit");
    if ("error" in a) return Response.json({ error: a.error }, { status: a.status });
    const phone = a.s.shop;
    const no = await checkFeature(phone, "zoho");
    if (no) return Response.json({ error: no, upgrade: true }, { status: 402 });
  }
  const s = open(req);
  if (!s) return NextResponse.json({ error: "Zoho Books is not connected" }, { status: 401 });
  const p = (await req.json()) as Payload;
  try {
    const { access_token: at } = await token({ grant_type: "refresh_token", refresh_token: s.refresh }, safeAccounts(s.accounts ?? null));
    const api = safeApi(s.api);
    const books = <T,>(a: string, path: string, org: string, init?: RequestInit) => call<T>(a, path, org, init, api);
    const india = s.india !== false;

    // customer: find by name, else create
    const found = await books<{ contacts: { contact_id: string }[] }>(at, `/contacts?contact_name=${encodeURIComponent(p.customer.name)}`, s.orgId);
    let customerId = found.contacts[0]?.contact_id;
    if (!customerId) {
      const created = await books<{ contact: { contact_id: string } }>(at, "/contacts", s.orgId, {
        method: "POST",
        body: JSON.stringify({
          contact_name: p.customer.name, contact_type: "customer",
          ...(!india ? {} : p.customer.gstin ? { gst_no: p.customer.gstin, gst_treatment: "business_gst" } : { gst_treatment: "consumer" }),
        }),
      });
      customerId = created.contact.contact_id;
    }

    // GST: tax groups (CGST+SGST) for same state, IGST taxes for other states
    const { taxes } = await books<{ taxes: Tax[] }>(at, "/settings/taxes", s.orgId);
    const taxFor = (rate: number) => taxes.find((t) => t.tax_percentage === rate && (!india ? true : p.interstate ? /igst/i.test(t.tax_name) : t.tax_type === "tax_group"))?.tax_id;

    const est = await books<{ estimate: { estimate_id: string; estimate_number: string } }>(at, "/estimates", s.orgId, {
      method: "POST",
      body: JSON.stringify({
        customer_id: customerId, date: p.date, reference_number: p.number,
        line_items: p.lines.map((l) => {
          const tax_id = l.gst > 0 ? taxFor(l.gst) : undefined;
          return { name: l.name, rate: l.rate, quantity: l.qty, ...(india && l.hsn ? { hsn_or_sac: l.hsn } : {}), ...(tax_id ? { tax_id } : {}) };
        }),
      }),
    });
    return NextResponse.json({ id: est.estimate.estimate_id, number: est.estimate.estimate_number });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
