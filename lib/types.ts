export type Unit = "PCS" | "BOX" | "KG" | "BAG" | "LTR" | "PKT" | "DOZ" | "TON";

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
}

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
  printSize: "A4" | "80mm";
  plan?: "free" | "basic" | "pro" | "enterprise";
  billing?: "monthly" | "yearly";
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  role: "Owner" | "Staff" | "Accountant";
}

export type SampleId = "kirana" | "fmcg";

export type Lang = "en" | "hi";

export interface State {
  lang: Lang;
  business: Business;
  members: Member[];
  items: Item[];
  parties: Party[];
  docs: Doc[];
  bills: Bill[];
}
