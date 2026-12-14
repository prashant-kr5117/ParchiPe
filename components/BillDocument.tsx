"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { billTotals, lineTaxable, money, rupeesInWords } from "@/lib/gst";
import { upiLink } from "@/lib/ledger";
import type { Bill, Business, Party } from "@/lib/types";

/** UPI QR for the amount due: the customer scans it with any UPI app. */
function useUpiQr(business: Business, amount: number, note: string) {
  const [src, setSrc] = useState<string | null>(null);
  const on = business.showUpiQr !== false && !!business.upiId && amount > 0;
  const link = on ? upiLink(business.upiId, business.name, amount, note) : "";
  useEffect(() => {
    if (!link) return setSrc(null);
    QRCode.toDataURL(link, { margin: 1, width: 240 }).then(setSrc).catch(() => setSrc(null));
  }, [link]);
  return src;
}

function fmtDate(d: string) {
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

/** The printable bill. A4 shows the full GST layout; 80mm is the thermal-printer roll. */
export function BillDocument({ bill, business, parties, size = "A4", due }: { bill: Bill; business: Business; parties: Party[]; size?: Business["printSize"]; due?: number }) {
  const party = parties.find((p) => p.id === bill.partyId);
  const t = billTotals(bill, business, parties);
  const title = bill.type === "invoice" ? "Tax invoice" : "Estimate";
  const qrAmount = bill.status === "cancelled" ? 0 : due ?? t.total;
  const qr = useUpiQr(business, qrAmount, `${bill.number}`);

  if (size === "80mm" || size === "58mm") {
    return (
      <div className={`print-area bg-white mx-auto p-4 font-mono leading-snug border border-line shadow-sm ${size === "58mm" ? "w-[220px] text-[10.5px]" : "w-[302px] text-[12px]"}`}>
        <div className="text-center">
          {business.logo && <img src={business.logo} alt="" className="mx-auto max-h-12 mb-1 grayscale" />}
          <p className="font-bold text-[14px]">{business.name}</p>
          <p>{business.address}</p>
          <p>GSTIN {business.gstin}</p>
          <p className="mt-1 font-bold uppercase">{title}</p>
        </div>
        <div className="border-t border-dashed border-ink my-2" />
        <p>No: {bill.number}</p>
        <p>Date: {fmtDate(bill.date)}</p>
        <p>To: {party?.name}</p>
        <div className="border-t border-dashed border-ink my-2" />
        {bill.lines.map((l, i) => (
          <div key={i} className="mb-1">
            <p>{l.name}</p>
            <p className="flex justify-between"><span>{l.qty} {l.unit} × {l.rate}</span><span>{lineTaxable(l).toFixed(2)}</span></p>
          </div>
        ))}
        <div className="border-t border-dashed border-ink my-2" />
        <p className="flex justify-between"><span>Taxable</span><span>{t.taxable.toFixed(2)}</span></p>
        {t.interstate ? <p className="flex justify-between"><span>IGST</span><span>{t.igst.toFixed(2)}</span></p> : <>
          <p className="flex justify-between"><span>CGST</span><span>{t.cgst.toFixed(2)}</span></p>
          <p className="flex justify-between"><span>SGST</span><span>{t.sgst.toFixed(2)}</span></p></>}
        <p className="flex justify-between"><span>Round off</span><span>{t.roundOff.toFixed(2)}</span></p>
        <p className="flex justify-between font-bold text-[14px]"><span>TOTAL</span><span>₹{t.total.toFixed(2)}</span></p>
        <div className="border-t border-dashed border-ink my-2" />
        {qr && <img src={qr} alt="UPI QR code to pay" className="mx-auto w-28 h-28" />}
        <p className="text-center">UPI: {business.upiId}{qr ? ` · Pay ₹${qrAmount.toFixed(0)}` : ""}</p>
        <p className="text-center">Thank you · ParchiPe</p>
      </div>
    );
  }

  return (
    <div className="print-area bg-white border border-line shadow-sm rounded-lg p-6 sm:p-10 text-[13px] leading-relaxed max-w-[860px] mx-auto">
      <div className="flex flex-wrap justify-between gap-6 pb-5 border-b-2 border-navy">
        <div className="flex gap-4 items-start">
          {business.logo && <img src={business.logo} alt="" className="max-h-16 max-w-24 object-contain" />}
          <div>
          <p className="text-[22px] font-bold text-navy leading-tight">{business.name}</p>
          <p className="text-mute">{business.address}</p>
          <p className="text-mute">Phone {business.phone} · {business.email}</p>
          <p className="font-semibold mt-1">GSTIN {business.gstin} · {business.state} ({business.stateCode})</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[20px] font-bold uppercase tracking-wide text-teal">{title}</p>
          <p><span className="text-mute">No.</span> <b>{bill.number}</b></p>
          <p><span className="text-mute">Date</span> <b>{fmtDate(bill.date)}</b></p>
          {bill.status === "cancelled" && <p className="text-bad font-bold mt-1">CANCELLED</p>}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 py-4 border-b border-line">
        <div>
          <p className="text-mute text-xs font-semibold">Bill to</p>
          <p className="font-bold text-[15px]">{party?.name ?? "—"}</p>
          {party?.address && <p>{party.address}</p>}
          <p>{party?.gstin ? `GSTIN ${party.gstin}` : "Unregistered (B2C)"}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-mute text-xs font-semibold">Place of supply</p>
          <p className="font-semibold">{party?.state ?? business.state} ({party?.stateCode ?? business.stateCode})</p>
          <p className="text-mute">{t.interstate ? "Inter-state: IGST applies" : "Intra-state: CGST + SGST apply"}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full mt-4 tnum">
          <thead>
            <tr className="bg-soft text-mute text-xs">
              <th className="text-left p-2 font-semibold">#</th>
              <th className="text-left p-2 font-semibold">Item</th>
              <th className="text-left p-2 font-semibold">HSN</th>
              <th className="text-right p-2 font-semibold">Qty</th>
              <th className="text-right p-2 font-semibold">Rate</th>
              <th className="text-right p-2 font-semibold">GST</th>
              <th className="text-right p-2 font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.lines.map((l, i) => (
              <tr key={i} className="border-b border-line">
                <td className="p-2 align-top">{i + 1}</td>
                <td className="p-2 align-top font-medium">{l.name}</td>
                <td className="p-2 align-top">{l.hsn}</td>
                <td className="p-2 align-top text-right whitespace-nowrap">{l.qty} {l.unit}</td>
                <td className="p-2 align-top text-right whitespace-nowrap">{money(l.rate)}</td>
                <td className="p-2 align-top text-right">{l.gst}%</td>
                <td className="p-2 align-top text-right whitespace-nowrap">{money(lineTaxable(l))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid sm:grid-cols-[1fr_300px] gap-6 mt-5">
        <div>
          <p className="text-mute text-xs font-semibold">Amount in words</p>
          <p className="font-semibold">{rupeesInWords(t.total)}</p>
          <table className="mt-3 text-xs tnum">
            <thead><tr className="text-mute"><th className="text-left pr-4 font-semibold">GST rate</th><th className="text-right pr-4 font-semibold">Taxable</th><th className="text-right font-semibold">Tax</th></tr></thead>
            <tbody>{t.byRate.map((r) => <tr key={r.rate}><td className="pr-4">{r.rate}%</td><td className="text-right pr-4">{money(r.taxable)}</td><td className="text-right">{money(r.tax)}</td></tr>)}</tbody>
          </table>
          <div className="mt-4 text-xs flex gap-4 items-start">
            {qr && <div className="text-center shrink-0"><img src={qr} alt="UPI QR code to pay" className="w-24 h-24 border border-line rounded" /><p className="text-[10px] text-mute mt-0.5">Scan to pay ₹{qrAmount.toLocaleString("en-IN")}</p></div>}
            <div>
              <p className="text-mute font-semibold">Bank and UPI</p>
              <p>{business.bankName} · A/c {business.bankAccount} · IFSC {business.ifsc}</p>
              <p>UPI ID <b>{business.upiId}</b></p>
              <p className="text-mute mt-2">{business.terms}</p>
            </div>
          </div>
        </div>
        <div className="tnum">
          <Row k="Taxable value" v={money(t.taxable)} />
          {t.interstate ? <Row k="IGST" v={money(t.igst)} /> : <><Row k="CGST" v={money(t.cgst)} /><Row k="SGST" v={money(t.sgst)} /></>}
          <Row k="Round off" v={money(t.roundOff)} />
          <div className="flex justify-between items-baseline border-t-2 border-navy mt-2 pt-2">
            <span className="font-bold">Total</span><span className="text-[20px] font-bold whitespace-nowrap">{money(t.total)}</span>
          </div>
          <div className="text-right text-xs text-mute mt-6">
            <p>For {business.name}</p>
            {business.signature ? <img src={business.signature} alt="Signature" className="ml-auto max-h-12 my-1" /> : <div className="h-10" />}
            <p>Authorised signatory</p>
          </div>
        </div>
      </div>
      <p className="text-center text-[11px] text-mute mt-8">Made with ParchiPe{bill.docId ? " · created from a scanned parchi" : ""}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between py-0.5"><span className="text-mute">{k}</span><span className="whitespace-nowrap">{v}</span></div>;
}
