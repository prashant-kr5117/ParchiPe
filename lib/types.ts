export type Unit = "PCS" | "BOX" | "KG" | "BAG" | "LTR" | "PKT" | "DOZ" | "TON" | "MTR" | "FT" | "SET" | "ROLL";

export interface Item {
  id: string;
  name: string;
  nameHi?: string;
  sku: string;
  barcode?: string;
  hsn: string;
  unit: Unit;
  rate: number; // selling rate, excluding GST
  gst: number; // percent
  aliases: string[];
  brand?: string;
  stock?: number; // pieces / units in hand; undefined = not tracked
  lowStock?: number; // warn at or below this
  cost?: number; // last purchase rate per unit, excluding GST
}

/** One change to stock: + coming in, - going out. */
export type StockKind = "purchase" | "sale" | "cancel" | "adjust";
export interface StockMove {
  id: string;
  itemId: string;
  at: string; // ISO time it was recorded
  date: string; // YYYY-MM-DD of the purchase / sale
  qty: number; // + in, - out
  kind: StockKind;
  ref?: string; // bill number or supplier bill number
  billId?: string;
  partyId?: string;
  cost?: number; // purchase rate per unit
  note?: string;
}

export interface Party {
  id: string;
  name: string;
  type: "customer" | "supplier";
  gstin?: string;
  state: string;
  stateCode: string;
  phone?: string;
  address?: string;
  legalName?: string;
  gstStatus?: string;
  kind?: PartyKind;
  city?: string;
  creditDays?: number; // udhaar due after this many days (default 15)
  promise?: { amount: number; date: string; note?: string }; // customer promised to pay
  dispute?: string; // customer disputes the amount: what they say
  /** Language for WhatsApp reminders and messages to this customer. */
  lang?: Lang;
}

export type PartyKind = "retail" | "contractor" | "plumber" | "electrician" | "dealer" | "builder";

export type PayMode = "cash" | "upi" | "bank" | "cheque";

/** Money received from a customer. billId is set when it was taken against one bill. */
export interface Payment {
  id: string;
  partyId: string;
  billId?: string;
  amount: number;
  date: string; // YYYY-MM-DD
  mode: PayMode;
  note?: string;
}

/** A reminder sent to a customer about money due (WhatsApp, call, visit). */
export interface Reminder {
  id: string;
  partyId: string;
  at: string; // ISO
  channel: "whatsapp" | "call" | "sms" | "visit";
  amount: number;
  note?: string;
}

export type MatchStatus = "exact" | "possible" | "unmatched";

export interface DocLine {
  id: string;
  raw: string; // text exactly as read from the parchi
  qty: number;
  unit: Unit;
  rate: number;
  confidence: number; // 0..1 from the reader
  itemId?: string;
  status: MatchStatus;
  reasons: string[];
  approved: boolean;
}

export type DocStatus = "processing" | "review" | "billed";

export interface Doc {
  id: string;
  name: string;
  createdAt: string; // ISO
  source: "camera" | "upload" | "sample";
  sample: SampleId;
  image?: string; // data URL of an uploaded photo (compressed)
  status: DocStatus;
  partyId?: string;
  partyHint?: string; // party name as read from the parchi
  lines: DocLine[];
  billId?: string;
  readBy?: "ai" | "ocr" | "sample";
  /** Sample parchi every new shop starts with; not counted against plan limits. */
  starter?: boolean;
  intent?: BillType; // what the shop wants to make from it
  pages?: number;
}

export interface BillLine {
  itemId?: string;
  name: string;
  hsn: string;
  qty: number;
  unit: Unit;
  rate: number;
  gst: number;
}

export type BillType = "estimate" | "invoice";

export interface Bill {
  id: string;
  number: string;
  type: BillType;
  date: string; // YYYY-MM-DD
  partyId: string;
  lines: BillLine[];
  docId?: string;
  status: "final" | "cancelled";
  convertedTo?: string; // estimate -> invoice id
  convertedFrom?: string;
  zoho?: ZohoSync;
  /** Estimate progress. Converted estimates count as won. */
  estStatus?: EstStatus;
  lostReason?: string;
  sentAt?: string; // ISO, when shared with the customer
  dueDate?: string; // invoice: when udhaar falls due
  notes?: string;
}

export type EstStatus = "draft" | "sent" | "accepted" | "lost";

export interface ZohoSync {
  status: "synced" | "error" | "demo";
  id?: string;
  number?: string;
  at: string;
  error?: string;
}

export interface Business {
  name: string;
  gstin: string;
  address: string;
  state: string;
  stateCode: string;
  phone: string;
  email: string;
  bankName: string;
  bankAccount: string;
  ifsc: string;
  upiId: string;
  terms: string;
  invoicePrefix: string;
  estimatePrefix: string;
  nextInvoice: number;
  nextEstimate: number;
  printSize: "A4" | "80mm" | "58mm";
  logo?: string; // data URL
  signature?: string; // data URL
  showUpiQr?: boolean;
  /** Log out after this many minutes of no use; 0 or missing = never. */
  autoLockMins?: number;
  trade?: string;
  plan?: "free" | "basic" | "pro" | "enterprise";
  billing?: "monthly" | "yearly";
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  role: "Owner" | "Manager" | "Staff" | "Accountant";
}

export type SampleId = "kirana" | "fmcg";

export type Lang = "en" | "hi" | "gu" | "mr" | "pa" | "bn" | "ta" | "te" | "kn";

export interface State {
  lang: Lang;
  business: Business;
  members: Member[];
  items: Item[];
  parties: Party[];
  docs: Doc[];
  bills: Bill[];
  payments: Payment[];
  reminders: Reminder[];
  /** Stock history, newest first. Missing in workspaces saved before stock tracking. */
  stockMoves?: StockMove[];
}
