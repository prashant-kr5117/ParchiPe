import type { Bill, BillLine, Business, Party } from "./types";

/** GST state codes (first two digits of a GSTIN). */
export const STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka", "30": "Goa",
  "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const B36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Check character for the first 14 characters of a GSTIN. */
export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = B36.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return B36[(36 - (sum % 36)) % 36];
}

export function makeGstin(first14: string) {
  return first14 + gstinCheckChar(first14);
}

export function validateGstin(g: string): { ok: boolean; message: string; stateCode?: string } {
  const v = g.trim().toUpperCase();
  if (!v) return { ok: true, message: "No GSTIN: treated as an unregistered buyer (B2C)." };
  if (!GSTIN_RE.test(v)) return { ok: false, message: "GSTIN format looks wrong: 15 characters, like 09AAKFA1234C1Z5." };
  const code = v.slice(0, 2);
  if (!STATES[code]) return { ok: false, message: `State code ${code} is not a valid GST state.` };
  if (gstinCheckChar(v.slice(0, 14)) !== v[14]) return { ok: false, message: "Check digit does not match. Please re-check the GSTIN." };
  return { ok: true, message: `Valid format · ${STATES[code]}`, stateCode: code };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function lineTaxable(l: BillLine) {
  return round2(l.qty * l.rate);
}

export interface Totals {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  roundOff: number;
  total: number;
  interstate: boolean;
  byRate: { rate: number; taxable: number; tax: number }[];
}

export function isInterstate(business: Business, party?: Party) {
  return !!party && party.stateCode !== business.stateCode;
}

export function totals(lines: BillLine[], interstate: boolean): Totals {
  const map = new Map<number, { taxable: number; tax: number }>();
  let taxable = 0;
  for (const l of lines) {
    const t = lineTaxable(l);
    taxable += t;
    const e = map.get(l.gst) ?? { taxable: 0, tax: 0 };
    e.taxable += t;
    e.tax += (t * l.gst) / 100;
    map.set(l.gst, e);
  }
  const tax = [...map.values()].reduce((s, e) => s + e.tax, 0);
  const cgst = interstate ? 0 : round2(tax / 2);
  const sgst = interstate ? 0 : round2(tax / 2);
  const igst = interstate ? round2(tax) : 0;
  const raw = round2(taxable) + cgst + sgst + igst;
  const total = Math.round(raw);
  return {
    taxable: round2(taxable), cgst, sgst, igst,
    roundOff: round2(total - raw), total, interstate,
    byRate: [...map.entries()].sort((a, b) => a[0] - b[0]).map(([rate, e]) => ({ rate, taxable: round2(e.taxable), tax: round2(e.tax) })),
  };
}

export function billTotals(bill: Bill, business: Business, parties: Party[]) {
  const party = parties.find((p) => p.id === bill.partyId);
  return totals(bill.lines, isInterstate(business, party));
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const money = (n: number) => inr.format(n);
export const money0 = (n: number) => inr0.format(n);
export const num = (n: number) => new Intl.NumberFormat("en-IN").format(n);

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function two(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`;
}
function three(n: number) {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? two(r) : ""].filter(Boolean).join(" ");
}
/** Indian numbering: crore, lakh, thousand. */
export function rupeesInWords(amount: number) {
  let n = Math.round(amount);
  if (n === 0) return "Zero Rupees Only";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${three(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (n) parts.push(three(n));
  return `${parts.join(" ")} Rupees Only`;
}
