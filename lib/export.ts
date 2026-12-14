import { billTotals, lineTaxable, round2 } from "./gst";
import type { Bill, Business, Item, Party, Payment } from "./types";

export function download(filename: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v: unknown) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(rows: (string | number | undefined)[][]) {
  // BOM so Excel opens Hindi text correctly
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

export function billsCSV(bills: Bill[], business: Business, parties: Party[]) {
  const head = ["Number", "Type", "Date", "Party", "GSTIN", "Taxable", "CGST", "SGST", "IGST", "Round off", "Total", "Status"];
  return toCSV([head, ...bills.map((b) => {
    const p = parties.find((x) => x.id === b.partyId);
    const t = billTotals(b, business, parties);
    return [b.number, b.type, b.date, p?.name, p?.gstin, t.taxable, t.cgst, t.sgst, t.igst, t.roundOff, t.total, b.status];
  })]);
}

export const ITEM_HEAD = ["Name", "Hindi name", "SKU", "Barcode", "HSN", "Unit", "Rate", "GST %", "Aliases", "Brand", "Stock", "Purchase rate", "Warn at"];

export function itemsCSV(items: Item[]) {
  return toCSV([ITEM_HEAD, ...items.map((i) => [i.name, i.nameHi, i.sku, i.barcode, i.hsn, i.unit, i.rate, i.gst, i.aliases.join(" | "), i.brand, i.stock, i.cost, i.lowStock])]);
}

/** Minimal CSV parser that handles quoted cells. */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tdate = (d: string) => d.replace(/-/g, "");

/** Tally import file. Choose what goes in: ledgers (masters), sales vouchers and receipts. */
export interface TallyOptions {
  from?: string; // yyyy-mm-dd, inclusive
  to?: string;
  masters?: boolean; // create customer ledgers and Sales / GST / Round Off ledgers
  sales?: boolean; // tax invoices as Sales vouchers
  receipts?: boolean; // payments received as Receipt vouchers
}

const amt = (n: number) => round2(n).toFixed(2);
const inRange = (d: string, o: TallyOptions) => (!o.from || d >= o.from) && (!o.to || d <= o.to);
const ledgerName = (p?: Party) => (p ? p.name : "Cash");
/** Tally needs unique ledger names: two customers with the same name get their city added. */
function names(parties: Party[]) {
  const count = new Map<string, number>();
  parties.forEach((p) => count.set(p.name, (count.get(p.name) ?? 0) + 1));
  return new Map(parties.map((p) => [p.id, (count.get(p.name) ?? 0) > 1 ? `${p.name} (${p.city ?? p.id})` : ledgerName(p)]));
}

function mastersXML(business: Business, parties: Party[], nm: Map<string, string>) {
  const tax = (name: string, head: string) => `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <LEDGER NAME="${esc(name)}" ACTION="Create">
      <NAME>${esc(name)}</NAME>
      <PARENT>Duties &amp; Taxes</PARENT>
      <TAXTYPE>GST</TAXTYPE>
      <GSTDUTYHEAD>${head}</GSTDUTYHEAD>
     </LEDGER>
    </TALLYMESSAGE>`;
  const plain = (name: string, parent: string) => `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <LEDGER NAME="${esc(name)}" ACTION="Create">
      <NAME>${esc(name)}</NAME>
      <PARENT>${esc(parent)}</PARENT>
     </LEDGER>
    </TALLYMESSAGE>`;
  const party = (p: Party) => `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <LEDGER NAME="${esc(nm.get(p.id)!)}" ACTION="Create">
      <NAME>${esc(nm.get(p.id)!)}</NAME>
      <PARENT>${p.type === "supplier" ? "Sundry Creditors" : "Sundry Debtors"}</PARENT>
      <ISBILLWISEON>Yes</ISBILLWISEON>
      <COUNTRYOFRESIDENCE>India</COUNTRYOFRESIDENCE>
      <LEDSTATENAME>${esc(p.state || business.state)}</LEDSTATENAME>
      <GSTREGISTRATIONTYPE>${p.gstin ? "Regular" : "Unregistered/Consumer"}</GSTREGISTRATIONTYPE>${p.gstin ? `
      <PARTYGSTIN>${esc(p.gstin)}</PARTYGSTIN>` : ""}${p.phone ? `
      <LEDGERMOBILE>${esc(p.phone.replace(/\s/g, ""))}</LEDGERMOBILE>` : ""}${p.address ? `
      <ADDRESS.LIST TYPE="String"><ADDRESS>${esc(p.address)}</ADDRESS></ADDRESS.LIST>` : ""}
     </LEDGER>
    </TALLYMESSAGE>`;
  return [
    plain("Sales", "Sales Accounts"), plain("Round Off", "Indirect Expenses"),
    tax("CGST", "Central Tax"), tax("SGST", "State Tax"), tax("IGST", "Integrated Tax"),
    ...parties.filter((p) => p.name !== "Cash").map(party),
  ];
}

function salesXML(bills: Bill[], business: Business, parties: Party[], nm: Map<string, string>) {
  return bills.map((b) => {
    const p = parties.find((x) => x.id === b.partyId);
    const party = p ? nm.get(p.id)! : "Cash";
    const t = billTotals(b, business, parties);
    const entry = (ledger: string, amount: number, positive: boolean, bill?: boolean) =>
      `      <ALLLEDGERENTRIES.LIST>\n        <LEDGERNAME>${esc(ledger)}</LEDGERNAME>\n        <ISDEEMEDPOSITIVE>${positive ? "Yes" : "No"}</ISDEEMEDPOSITIVE>\n        <AMOUNT>${amt(amount)}</AMOUNT>${bill ? `\n        <BILLALLOCATIONS.LIST><NAME>${esc(b.number)}</NAME><BILLTYPE>New Ref</BILLTYPE><AMOUNT>${amt(amount)}</AMOUNT></BILLALLOCATIONS.LIST>` : ""}\n      </ALLLEDGERENTRIES.LIST>`;
    const rows = [
      entry(party, -t.total, true, true),
      entry("Sales", t.taxable, false),
      ...(t.cgst ? [entry("CGST", t.cgst, false), entry("SGST", t.sgst, false)] : []),
      ...(t.igst ? [entry("IGST", t.igst, false)] : []),
      ...(t.roundOff ? [entry("Round Off", t.roundOff, false)] : []),
    ];
    const narration = b.lines.map((l) => `${l.name} ${l.qty} ${l.unit} @ ${l.rate} = ${lineTaxable(l)}`).join("; ");
    return `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <VOUCHER VCHTYPE="Sales" ACTION="Create">
      <DATE>${tdate(b.date)}</DATE>
      <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
      <VOUCHERNUMBER>${esc(b.number)}</VOUCHERNUMBER>
      <PARTYLEDGERNAME>${esc(party)}</PARTYLEDGERNAME>${p?.gstin ? `
      <PARTYGSTIN>${esc(p.gstin)}</PARTYGSTIN>` : ""}
      <PLACEOFSUPPLY>${esc(p?.state || business.state)}</PLACEOFSUPPLY>
      <NARRATION>${esc(narration)}</NARRATION>
${rows.join("\n")}
     </VOUCHER>
    </TALLYMESSAGE>`;
  });
}

function receiptsXML(payments: Payment[], bills: Bill[], business: Business, parties: Party[], nm: Map<string, string>) {
  const bank = business.bankName ? business.bankName : "Bank";
  return payments.map((pay, i) => {
    const p = parties.find((x) => x.id === pay.partyId);
    const party = p ? nm.get(p.id)! : "Cash";
    const into = pay.mode === "cash" ? "Cash" : bank;
    const ref = bills.find((b) => b.id === pay.billId)?.number;
    return `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <VOUCHER VCHTYPE="Receipt" ACTION="Create">
      <DATE>${tdate(pay.date)}</DATE>
      <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
      <VOUCHERNUMBER>RCPT-${i + 1}</VOUCHERNUMBER>
      <PARTYLEDGERNAME>${esc(party)}</PARTYLEDGERNAME>
      <NARRATION>${esc(`${pay.mode.toUpperCase()}${ref ? ` against ${ref}` : ""}${pay.note ? `. ${pay.note}` : ""}`)}</NARRATION>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>${esc(party)}</LEDGERNAME>
        <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
        <AMOUNT>${amt(pay.amount)}</AMOUNT>${ref ? `
        <BILLALLOCATIONS.LIST><NAME>${esc(ref)}</NAME><BILLTYPE>Agst Ref</BILLTYPE><AMOUNT>${amt(pay.amount)}</AMOUNT></BILLALLOCATIONS.LIST>` : ""}
      </ALLLEDGERENTRIES.LIST>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>${esc(into)}</LEDGERNAME>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <AMOUNT>${amt(-pay.amount)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
     </VOUCHER>
    </TALLYMESSAGE>`;
  });
}

/**
 * Tally XML for Gateway of Tally → Import → Masters / Transactions. TallyPrime reads one file with both.
 * Draft format for the demo: import into a test company first and check the GST ledgers before real data.
 */
export function tallyExport(s: { bills: Bill[]; payments?: Payment[]; business: Business; parties: Party[] }, o: TallyOptions = { masters: true, sales: true }) {
  const bills = s.bills.filter((b) => b.type === "invoice" && b.status === "final" && inRange(b.date, o));
  const pays = (s.payments ?? []).filter((p) => inRange(p.date, o));
  const used = new Set([...(o.sales ? bills.map((b) => b.partyId) : []), ...(o.receipts ? pays.map((p) => p.partyId) : [])]);
  const parties = s.parties.filter((p) => used.has(p.id));
  const nm = names(s.parties);
  const parts = [
    ...(o.masters ? mastersXML(s.business, parties, nm) : []),
    ...(o.sales ? salesXML(bills, s.business, s.parties, nm) : []),
    ...(o.receipts ? receiptsXML(pays, s.bills, s.business, s.parties, nm) : []),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
 <HEADER>
  <TALLYREQUEST>Import Data</TALLYREQUEST>
 </HEADER>
 <BODY>
  <IMPORTDATA>
   <REQUESTDESC>
    <REPORTNAME>All Masters</REPORTNAME>
    <STATICVARIABLES><SVCURRENTCOMPANY>${esc(s.business.name)}</SVCURRENTCOMPANY></STATICVARIABLES>
   </REQUESTDESC>
   <REQUESTDATA>
${parts.join("\n")}
   </REQUESTDATA>
  </IMPORTDATA>
 </BODY>
</ENVELOPE>
`;
  return { xml, counts: { ledgers: o.masters ? parties.length + 5 : 0, sales: o.sales ? bills.length : 0, receipts: o.receipts ? pays.length : 0 } };
}

/** Sales vouchers with the ledgers they need (kept for older callers). */
export function tallyXML(bills: Bill[], business: Business, parties: Party[]) {
  return tallyExport({ bills, business, parties }, { masters: true, sales: true }).xml;
}

/** Shrinks a photo to at most 1400px and JPEG so it fits in browser storage. */
export function compressImage(file: File, max = 1400): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; // logos with a see-through background would turn black as JPEG
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This file could not be opened as an image.")); };
    img.src = url;
  });
}
