import { billTotals, lineTaxable, round2 } from "./gst";
import type { Bill, Business, Item, Party } from "./types";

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

export const ITEM_HEAD = ["Name", "Hindi name", "SKU", "Barcode", "HSN", "Unit", "Rate", "GST %", "Aliases", "Brand", "Stock"];

export function itemsCSV(items: Item[]) {
  return toCSV([ITEM_HEAD, ...items.map((i) => [i.name, i.nameHi, i.sku, i.barcode, i.hsn, i.unit, i.rate, i.gst, i.aliases.join(" | "), i.brand, i.stock])]);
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

/**
 * Tally XML for importing sales vouchers (Gateway of Tally → Import → Transactions).
 * Ledger names must already exist in Tally: the party, "Sales", "CGST", "SGST", "IGST" and "Round Off".
 * This is a draft format for the demo: verify it on a test company before importing real data.
 */
export function tallyXML(bills: Bill[], business: Business, parties: Party[]) {
  const vouchers = bills.filter((b) => b.type === "invoice" && b.status === "final").map((b) => {
    const p = parties.find((x) => x.id === b.partyId);
    const t = billTotals(b, business, parties);
    const entry = (ledger: string, amount: number, positive: boolean) =>
      `      <ALLLEDGERENTRIES.LIST>\n        <LEDGERNAME>${esc(ledger)}</LEDGERNAME>\n        <ISDEEMEDPOSITIVE>${positive ? "Yes" : "No"}</ISDEEMEDPOSITIVE>\n        <AMOUNT>${round2(amount).toFixed(2)}</AMOUNT>\n      </ALLLEDGERENTRIES.LIST>`;
    const rows = [
      entry(p?.name ?? "Cash", -t.total, true),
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
      <PARTYLEDGERNAME>${esc(p?.name ?? "Cash")}</PARTYLEDGERNAME>
      <NARRATION>${esc(narration)}</NARRATION>
${rows.join("\n")}
     </VOUCHER>
    </TALLYMESSAGE>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
 <HEADER>
  <TALLYREQUEST>Import Data</TALLYREQUEST>
 </HEADER>
 <BODY>
  <IMPORTDATA>
   <REQUESTDESC>
    <REPORTNAME>Vouchers</REPORTNAME>
   </REQUESTDESC>
   <REQUESTDATA>
${vouchers.join("\n")}
   </REQUESTDATA>
  </IMPORTDATA>
 </BODY>
</ENVELOPE>
`;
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
