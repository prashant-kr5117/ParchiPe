import { makeGstin } from "./gst";
import { matchLine } from "./match";
import { SAMPLES } from "./samples";
import type { Bill, BillLine, Doc, Item, Party, Payment, PayMode, Reminder, State } from "./types";

/** All data below is sample data for the demo. GST rates are examples: confirm current rates before real use. */

export const SEED_ITEMS: Item[] = [
  { id: "it1", name: "Aashirvaad Whole Wheat Atta 5 kg", nameHi: "आशीर्वाद आटा 5 कि.ग्रा.", sku: "AA-5KG", barcode: "8901725181222", hsn: "1101", unit: "PCS", rate: 265, gst: 5, brand: "Aashirvaad", stock: 120, lowStock: 10, aliases: [] },
  { id: "it2", name: "Fortune Soyabean Oil 1 L", nameHi: "फॉर्च्यून सोयाबीन तेल 1 ली", sku: "FSO-1L", hsn: "1507", unit: "PCS", rate: 142, gst: 5, brand: "Fortune", stock: 8, lowStock: 10, aliases: [] },
  { id: "it3", name: "Parle-G Biscuits 250 g", nameHi: "पारले जी बिस्कुट 250 ग्राम", sku: "PG-250", barcode: "8901719110016", hsn: "1905", unit: "PCS", rate: 24, gst: 5, brand: "Parle", stock: 400, lowStock: 10, aliases: [] },
  { id: "it4", name: "Tata Salt 1 kg", nameHi: "टाटा नमक 1 कि.ग्रा.", sku: "TS-1KG", hsn: "2501", unit: "PCS", rate: 28, gst: 0, brand: "Tata", stock: 60, lowStock: 10, aliases: [] },
  { id: "it5", name: "Surf Excel Easy Wash 1 kg", nameHi: "सर्फ एक्सेल ईज़ी वॉश 1 कि.ग्रा.", sku: "SE-1KG", hsn: "3402", unit: "PCS", rate: 112, gst: 18, brand: "Surf Excel", stock: 40, lowStock: 10, aliases: [] },
  { id: "it6", name: "Gowardhan Ghee 1 L", nameHi: "गोवर्धन घी 1 लीटर", sku: "GG-1L", hsn: "0405", unit: "PCS", rate: 610, gst: 5, brand: "Gowardhan", stock: 4, lowStock: 10, aliases: [] },
  { id: "it7", name: "Tata Tea Gold 500 g", nameHi: "टाटा टी गोल्ड 500 ग्राम", sku: "TTG-500", hsn: "0902", unit: "PCS", rate: 285, gst: 5, brand: "Tata", stock: 30, lowStock: 10, aliases: [] },
  { id: "it8", name: "Colgate Strong Teeth Toothpaste 200 g", nameHi: "कोलगेट 200 ग्राम", sku: "CST-200", hsn: "3306", unit: "PCS", rate: 118, gst: 5, brand: "Colgate", stock: 72, lowStock: 10, aliases: [] },
  { id: "it9", name: "Maggi 2-Minute Noodles 70 g (12 pack)", nameHi: "मैगी 12 पैक", sku: "MAG-12", hsn: "1902", unit: "PKT", rate: 168, gst: 5, brand: "Nestle", stock: 20, lowStock: 10, aliases: [] },
  { id: "it10", name: "Dettol Original Soap 125 g", nameHi: "डेटॉल साबुन 125 ग्राम", sku: "DOS-125", hsn: "3401", unit: "PCS", rate: 48, gst: 5, brand: "Dettol", stock: 96, lowStock: 10, aliases: [] },
  { id: "it11", name: "Everest Turmeric Powder 200 g", nameHi: "एवरेस्ट हल्दी पाउडर 200 ग्राम", sku: "ETP-200", hsn: "0910", unit: "PCS", rate: 62, gst: 5, stock: 0, lowStock: 10, aliases: [] },
  { id: "it12", name: "Daawat Rozana Basmati Rice 5 kg", nameHi: "दावत बासमती चावल 5 कि.ग्रा.", sku: "DRB-5KG", hsn: "1006", unit: "PCS", rate: 465, gst: 5, brand: "Daawat", stock: 25, lowStock: 10, aliases: [] },
  { id: "it13", name: "Fortune Mustard Oil 1 L", nameHi: "फॉर्च्यून सरसों तेल 1 ली", sku: "FMO-1L", hsn: "1514", unit: "PCS", rate: 178, gst: 5, brand: "Fortune", stock: 18, lowStock: 10, aliases: [] },
  { id: "it14", name: "Amul Butter 500 g", nameHi: "अमूल मक्खन 500 ग्राम", sku: "AB-500", hsn: "0405", unit: "PCS", rate: 285, gst: 5, brand: "Amul", stock: 10, lowStock: 10, aliases: [] },
  { id: "it15", name: "Vim Dishwash Bar 300 g", nameHi: "विम बार 300 ग्राम", sku: "VIM-300", hsn: "3402", unit: "PCS", rate: 30, gst: 18, brand: "Vim", stock: 150, lowStock: 10, aliases: [] },
  { id: "it16", name: "Tata Sampann Toor Dal 1 kg", nameHi: "टाटा संपन्न तूर दाल 1 कि.ग्रा.", sku: "TTD-1KG", hsn: "0713", unit: "PCS", rate: 172, gst: 0, brand: "Tata", stock: 35, lowStock: 10, aliases: [] },
];

const BIZ_GSTIN = makeGstin("09AAKFA1234C1Z");

export const SEED_PARTIES: Party[] = [
  { id: "p1", name: "Ram General Store", type: "customer", gstin: makeGstin("09ABCPR4521K1Z"), state: "Uttar Pradesh", stateCode: "09", phone: "98110 42210", address: "Shastri Nagar, Ghaziabad", kind: "retail", city: "Ghaziabad", creditDays: 15 },
  { id: "p2", name: "Gupta Provision Store", type: "customer", gstin: makeGstin("07AAHFG7781Q1Z"), state: "Delhi", stateCode: "07", phone: "98730 11872", address: "Laxmi Nagar, Delhi", kind: "dealer", city: "Delhi", creditDays: 30 },
  { id: "p3", name: "Sharma Kirana", type: "customer", state: "Uttar Pradesh", stateCode: "09", phone: "99580 33901", address: "Raj Nagar, Ghaziabad", kind: "retail", city: "Ghaziabad", creditDays: 7 },
  { id: "p4", name: "Verma Super Mart", type: "customer", gstin: makeGstin("09AARFV2290L1Z"), state: "Uttar Pradesh", stateCode: "09", phone: "98184 77120", address: "Indirapuram, Ghaziabad", kind: "dealer", city: "Ghaziabad", creditDays: 30 },
  { id: "p5", name: "Singh Departmental Store", type: "customer", gstin: makeGstin("06ABBPS6612M1Z"), state: "Haryana", stateCode: "06", phone: "98990 22018", address: "Sector 15, Faridabad", kind: "dealer", city: "Faridabad", creditDays: 30 },
  { id: "p6", name: "Shree Balaji Traders", type: "supplier", gstin: makeGstin("09AAGFS5108D1Z"), state: "Uttar Pradesh", stateCode: "09", phone: "98100 55410", address: "Naya Ganj, Ghaziabad" },
  { id: "p7", name: "Cash customer", type: "customer", state: "Uttar Pradesh", stateCode: "09", kind: "retail", city: "Ghaziabad", creditDays: 0 },
];

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function iso(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function todayISO() {
  return iso(new Date());
}

function seedBills(): { bills: Bill[]; docs: Doc[]; payments: Payment[]; nextInvoice: number; nextEstimate: number } {
  const r = rng(42);
  const bills: Bill[] = [];
  const docs: Doc[] = [];
  const payments: Payment[] = [];
  const modes: PayMode[] = ["cash", "upi", "upi", "bank"];
  const customers = SEED_PARTIES.filter((p) => p.type === "customer");
  let inv = 101, est = 41;
  const today = new Date();
  for (let i = 44; i >= 1; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - Math.floor(i * 0.9));
    const party = customers[Math.floor(r() * customers.length)];
    const n = 3 + Math.floor(r() * 5);
    const picked = [...SEED_ITEMS].sort(() => r() - 0.5).slice(0, n);
    const lines: BillLine[] = picked.map((it) => ({
      itemId: it.id, name: it.name, hsn: it.hsn, unit: it.unit, rate: it.rate, gst: it.gst,
      qty: [6, 10, 12, 20, 24, 36, 50][Math.floor(r() * 7)],
    }));
    const isEstimate = r() < 0.22;
    const id = `b${i}`;
    const docId = r() < 0.75 ? `d${i}` : undefined;
    bills.push({
      id, type: isEstimate ? "estimate" : "invoice",
      number: isEstimate ? `EST/26-27/${String(est++).padStart(4, "0")}` : `AWM/26-27/${String(inv++).padStart(4, "0")}`,
      date: iso(d), partyId: party.id, lines, docId, status: r() < 0.04 ? "cancelled" : "final",
      ...(isEstimate ? (() => {
        const x = r();
        return x < 0.35 ? { estStatus: "sent" as const, sentAt: d.toISOString() } : x < 0.6 ? { estStatus: "accepted" as const, sentAt: d.toISOString() }
          : x < 0.85 ? { estStatus: "lost" as const, lostReason: ["Price too high", "Item not in stock", "Bought from another shop", "Wanted another brand"][Math.floor(r() * 4)] } : { estStatus: "draft" as const };
      })() : {}),
    });
    if (!isEstimate) {
      // most bills are paid at the counter; some go on udhaar (credit), some are part paid
      const total = Math.round(lines.reduce((a, l) => a + l.qty * l.rate * (1 + l.gst / 100), 0));
      const x = r();
      const cash = party.id === "p7";
      if (cash || x < 0.55) payments.push({ id: `pay${i}`, partyId: party.id, billId: id, amount: total, date: iso(d), mode: modes[Math.floor(r() * modes.length)] });
      else if (x < 0.75) payments.push({ id: `pay${i}`, partyId: party.id, billId: id, amount: Math.round(total * 0.4 / 100) * 100, date: iso(d), mode: "cash", note: "Part payment" });
    }
    if (docId) {
      docs.push({
        id: docId, name: `parchi-${iso(d)}-${i}.jpg`, createdAt: d.toISOString(), source: r() < 0.6 ? "camera" : "upload",
        sample: r() < 0.5 ? "kirana" : "fmcg", status: "billed", partyId: party.id, billId: id, lines: [],
      });
    }
  }
  return { bills: bills.reverse(), docs: docs.reverse(), payments: payments.reverse(), nextInvoice: inv, nextEstimate: est };
}

export function buildReviewDoc(id: string, sample: "kirana" | "fmcg", items: Item[], createdAt: string, partyId?: string): Doc {
  const s = SAMPLES[sample];
  return {
    id, name: `parchi-${createdAt.slice(0, 10)}-${id}.jpg`, createdAt, source: "camera", sample, status: "review",
    partyHint: s.party, partyId,
    lines: s.lines.map((l, i) => {
      const m = matchLine(l.raw, l.unit, l.rate, items);
      return { id: `${id}-l${i}`, raw: l.raw, qty: l.qty, unit: l.unit, rate: l.rate, confidence: l.confidence, itemId: m.itemId, status: m.status, reasons: m.reasons, approved: m.status === "exact" };
    }),
  };
}

export function seedState(): State {
  const { bills, docs, payments, nextInvoice, nextEstimate } = seedBills();
  const now = new Date();
  const h = (hrs: number) => new Date(now.getTime() - hrs * 3600_000).toISOString();
  const review: Doc[] = [
    buildReviewDoc("r1", "kirana", SEED_ITEMS, h(1), "p1"),
    buildReviewDoc("r2", "fmcg", SEED_ITEMS, h(3), "p2"),
    buildReviewDoc("r3", "kirana", SEED_ITEMS, h(5), "p4"),
  ];
  return {
    lang: "en",
    business: {
      name: "Agarwal Wholesale Mart", gstin: BIZ_GSTIN, address: "Shop 14, Naya Ganj Market, Ghaziabad 201001",
      state: "Uttar Pradesh", stateCode: "09", phone: "98110 20456", email: "accounts@agarwalmart.example",
      bankName: "State Bank of India", bankAccount: "XXXX XXXX 4521", ifsc: "SBIN0001234", upiId: "agarwalmart@sbi",
      terms: "Goods once sold will not be taken back. Subject to Ghaziabad jurisdiction.",
      invoicePrefix: "AWM/26-27/", estimatePrefix: "EST/26-27/", nextInvoice, nextEstimate, printSize: "A4",
    },
    members: [
      { id: "m1", name: "Aditi Agarwal", phone: "98110 20456", role: "Owner" },
      { id: "m2", name: "Rohit Kumar", phone: "98731 66120", role: "Staff" },
    ],
    items: SEED_ITEMS.map((i) => ({ ...i, cost: Math.round(i.rate * 0.86) })),
    stockMoves: SEED_ITEMS.filter((i) => i.stock !== undefined).slice(0, 8).map((i, n) => ({
      id: `sm-seed-${i.id}`, itemId: i.id, at: h(24 * (2 + n)), date: iso(new Date(now.getTime() - (2 + n) * 86_400_000)),
      qty: Math.max(6, Math.round((i.stock ?? 0) / 2)), kind: "purchase" as const, partyId: "p6", ref: `SBT/${1180 + n}`, cost: Math.round(i.rate * 0.86),
    })),
    parties: SEED_PARTIES.map((p) => p.id === "p4" ? { ...p, promise: { amount: 15000, date: iso(new Date(now.getTime() + 3 * 86_400_000)), note: "Will pay on Saturday" } } : p.id === "p2" ? { ...p, dispute: "Says 2 boxes of Surf Excel were returned" } : p),
    docs: [...review, ...docs].map((d) => ({ ...d, starter: true })),
    bills,
    payments,
    reminders: [
      { id: "rm1", partyId: "p4", at: h(26), channel: "whatsapp", amount: 0, note: "Sent bill list and UPI link" },
      { id: "rm2", partyId: "p4", at: h(2), channel: "call", amount: 0, note: "Said he will pay on Saturday" },
    ] satisfies Reminder[],
  };
}

/** Older saved workspaces had no payments: treat their past invoices as paid so no udhaar appears from nowhere. */
export function upgradeState(s: State): State {
  if (Array.isArray(s.payments) && Array.isArray(s.reminders)) return s;
  const payments: Payment[] = s.payments ?? s.bills.filter((b) => b.type === "invoice" && b.status === "final").map((b) => ({
    id: `pay-${b.id}`, partyId: b.partyId, billId: b.id, date: b.date, mode: "cash" as const,
    amount: Math.round(b.lines.reduce((a, l) => a + l.qty * l.rate * (1 + l.gst / 100), 0)),
  }));
  return { ...s, payments, reminders: s.reminders ?? [] };
}
