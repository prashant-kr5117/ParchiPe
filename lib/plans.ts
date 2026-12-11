/**
 * Plans, prices and which features each plan includes.
 * The landing page, the pricing page and every feature lock read from here: change prices or limits in this file only.
 * Prices are indicative for early customers.
 */

export type PlanId = "free" | "basic" | "pro" | "enterprise";
export type Feature = "zoho" | "aiReader" | "tallyXml" | "gstinLookup";

export interface Plan {
  id: PlanId;
  name: string;
  monthly: number | null; // null = custom quote
  yearly: number | null; // per year, paid yearly
  priceNote?: string;
  tagline: string;
  highlights: string[];
  hot?: boolean;
  features: Feature[];
  /** Monthly limits; null = no limit. Checked on the server when the database is on. */
  limits: { parchis: number | null; aiReads: number | null; gstin: number | null; users: number | null };
}

export const PLANS: Plan[] = [
  {
    id: "free", name: "Free", monthly: 0, yearly: 0,
    tagline: "Try ParchiPe in your shop, free for ever.",
    highlights: ["30 parchis a month", "1 user", "Free reader on the phone", "Estimates, GST bills and WhatsApp share"],
    features: ["gstinLookup"],
    limits: { parchis: 30, aiReads: 0, gstin: 10, users: 1 },
  },
  {
    id: "basic", name: "Basic", monthly: 1499, yearly: 14990,
    tagline: "For one shop starting with digital bills.",
    highlights: ["Up to 200 parchis a month", "3 users", "Estimates and GST invoices", "Excel, CSV, PDF and Tally XML"],
    features: ["tallyXml", "gstinLookup"],
    limits: { parchis: 200, aiReads: 0, gstin: 50, users: 3 },
  },
  {
    id: "pro", name: "Professional", monthly: 4999, yearly: 49990, hot: true,
    tagline: "For busy shops that keep books in Zoho.",
    highlights: ["Unlimited parchis", "10 users", "AI reader for handwritten parchis", "Zoho Books sync"],
    features: ["tallyXml", "gstinLookup", "aiReader", "zoho"],
    limits: { parchis: null, aiReads: 1000, gstin: null, users: 10 },
  },
  {
    id: "enterprise", name: "Enterprise", monthly: 9999, yearly: null, priceNote: "starting price",
    tagline: "For distributors and accountants with many shops.",
    highlights: ["Unlimited users and volume", "Several Zoho Books organisations", "Custom rules and approvals", "Priority support and onboarding"],
    features: ["tallyXml", "gstinLookup", "aiReader", "zoho"],
    limits: { parchis: null, aiReads: null, gstin: null, users: null },
  },
];

export const planById = (id?: PlanId) => PLANS.find((p) => p.id === (id ?? "pro"))!;
export const includes = (id: PlanId | undefined, f: Feature) => planById(id).features.includes(f);
/** Cheapest plan that includes a feature, for "available on …" messages. */
export const minPlanFor = (f: Feature) => PLANS.find((p) => p.features.includes(f))!;

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

/* ---------- comparison table ---------- */

export type Cell = boolean | string | { soon: true; text?: string };
export interface Row { label: string; hint?: string; cells: [Cell, Cell, Cell, Cell] }
export interface Group { title: string; rows: Row[] }

const soon = (text?: string): Cell => ({ soon: true, text });

export const COMPARE: Group[] = [
  {
    title: "Scan and read parchis",
    rows: [
      { label: "Parchis per month", cells: ["30", "200", "Unlimited", "Unlimited"] },
      { label: "Free reader on the phone", hint: "Printed and neat parchis, Hindi + English", cells: [true, true, true, true] },
      { label: "AI reader for handwriting", hint: "Used only when the free reader is unsure", cells: [false, false, "1,000 a month", "Unlimited"] },
      { label: "Match lines to your items", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Estimates and bills",
    rows: [
      { label: "Estimates (kachcha bill)", cells: [true, true, true, true] },
      { label: "GST tax invoices (pakka bill)", cells: [true, true, true, true] },
      { label: "A4 and thermal printing", cells: [true, true, true, true] },
      { label: "Share on WhatsApp", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Dashboard and reports",
    rows: [
      { label: "Estimates dashboard", cells: [true, true, true, true] },
      { label: "Sales and GST reports", cells: ["This month only", true, true, true] },
      { label: "Excel / CSV / PDF export", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Business details",
    rows: [
      { label: "Fetch business details from GSTIN", cells: ["10 a month", "50 a month", "Unlimited", "Unlimited"] },
    ],
  },
  {
    title: "Integrations",
    rows: [
      { label: "Zoho Books sync", hint: "Connect your own Zoho account; estimates go to Zoho with customer, HSN and GST", cells: [false, false, "1 organisation", "Several organisations"] },
      { label: "Tally XML export", cells: [false, true, true, true] },
      { label: "TallyPrime live sync", cells: [false, false, soon(), soon()] },
      { label: "GST e-invoice and e-way bill", cells: [false, false, soon(), soon()] },
      { label: "WhatsApp Business: parchi in, bill out", cells: [false, false, false, soon()] },
    ],
  },
  {
    title: "Team and support",
    rows: [
      { label: "Users", cells: ["1", "3", "10", "Unlimited"] },
      { label: "Owner, manager and staff roles", cells: [false, true, true, true] },
      { label: "Support", cells: ["Help articles", "Email", "Email and WhatsApp", "Priority, with onboarding"] },
    ],
  },
];
