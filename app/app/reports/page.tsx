"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarClock, Download, FileSpreadsheet, IndianRupee, Printer, Receipt, Wallet } from "lucide-react";
import { Button, Card, PageHeader, Pill, Stat, cls } from "@/components/ui";
import { MODES } from "@/components/Money";
import { download, tallyExport, toCSV } from "@/lib/export";
import { billTotals, lineTaxable, money, money0, round2 } from "@/lib/gst";
import { ageing, ledgers } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { usePlan } from "@/lib/zoho-client";
import { tx } from "@/lib/tx";

type Tab = "gst" | "register" | "collections" | "udhaar";

const monthLabel = (m: string) => new Date(m + "-01T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const dmy = (d: string) => d.split("-").reverse().join("/");

/** GSTR-1 is due on the 11th and GSTR-3B on the 20th of the next month (monthly filers). */
function dueDates(month: string) {
  const [y, m] = month.split("-").map(Number);
  const next = new Date(y, m, 1); // JS months are 0-based, so this is the next month
  const iso = (day: number) => `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { gstr1: iso(11), gstr3b: iso(20) };
}

export default function Reports() {
  const { state } = useStore();
  const tallyOk = usePlan().has("tallyXml");
  const today = todayISO();
  const months = useMemo(() => {
    const set = new Set(state.bills.map((b) => b.date.slice(0, 7)));
    set.add(today.slice(0, 7));
    return [...set].sort().reverse();
  }, [state.bills, today]);
  const [month, setMonth] = useState(months[0] ?? today.slice(0, 7));
  const [tab, setTab] = useState<Tab>("gst");

  const r = useMemo(() => {
    const inv = state.bills.filter((b) => b.type === "invoice" && b.status === "final" && b.date.startsWith(month))
      .map((b) => ({ b, t: billTotals(b, state.business, state.parties), party: state.parties.find((p) => p.id === b.partyId) }))
      .sort((a, b) => a.b.date.localeCompare(b.b.date));
    const sum = (xs: typeof inv, k: "taxable" | "cgst" | "sgst" | "igst" | "total") => round2(xs.reduce((a, x) => a + x.t[k], 0));
    const b2b = inv.filter((x) => x.party?.gstin), b2c = inv.filter((x) => !x.party?.gstin);

    // B2C small: grouped by place of supply and rate (GSTR-1 table 7)
    const b2cs = new Map<string, { state: string; rate: number; taxable: number; tax: number }>();
    b2c.forEach(({ t, party }) => t.byRate.forEach((x) => {
      const key = `${party?.stateCode ?? state.business.stateCode}-${x.rate}`;
      const e = b2cs.get(key) ?? { state: `${party?.stateCode ?? state.business.stateCode}-${party?.state ?? state.business.state}`, rate: x.rate, taxable: 0, tax: 0 };
      e.taxable += x.taxable; e.tax += x.tax; b2cs.set(key, e);
    }));

    // HSN summary (GSTR-1 table 12)
    const hsn = new Map<string, { hsn: string; qty: number; unit: string; taxable: number; rate: number; tax: number }>();
    inv.forEach(({ b }) => b.lines.forEach((l) => {
      const key = `${l.hsn}-${l.gst}`;
      const e = hsn.get(key) ?? { hsn: l.hsn || "—", qty: 0, unit: l.unit, taxable: 0, rate: l.gst, tax: 0 };
      e.qty += l.qty; e.taxable += lineTaxable(l); e.tax += (lineTaxable(l) * l.gst) / 100; hsn.set(key, e);
    }));

    const rates = new Map<number, { taxable: number; tax: number }>();
    inv.forEach(({ t }) => t.byRate.forEach((x) => { const e = rates.get(x.rate) ?? { taxable: 0, tax: 0 }; e.taxable += x.taxable; e.tax += x.tax; rates.set(x.rate, e); }));

    const pays = state.payments.filter((p) => p.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
    const byMode = MODES.map((m) => ({ ...m, total: pays.filter((p) => p.mode === m.v).reduce((a, p) => a + p.amount, 0), n: pays.filter((p) => p.mode === m.v).length }));

    return {
      inv, b2b, b2c, pays, byMode,
      taxable: sum(inv, "taxable"), cgst: sum(inv, "cgst"), sgst: sum(inv, "sgst"), igst: sum(inv, "igst"), total: sum(inv, "total"),
      b2bTaxable: sum(b2b, "taxable"), b2cTaxable: sum(b2c, "taxable"),
      b2cs: [...b2cs.values()].sort((a, b) => a.state.localeCompare(b.state) || a.rate - b.rate),
      hsn: [...hsn.values()].sort((a, b) => a.hsn.localeCompare(b.hsn)),
      rates: [...rates.entries()].sort((a, b) => a[0] - b[0]),
      cancelled: state.bills.filter((b) => b.type === "invoice" && b.status === "cancelled" && b.date.startsWith(month)).length,
    };
  }, [state, month]);

  const owing = useMemo(() => [...ledgers(state, today).values()].filter((l) => l.balance > 0.5).sort((a, b) => b.balance - a.balance), [state, today]);
  const age = ageing(owing);
  const due = dueDates(month);
  const label = monthLabel(month);

  function exportGstr1() {
    const rows: (string | number | undefined)[][] = [
      [`GSTR-1 working for ${label}`, `GSTIN ${state.business.gstin}`], [],
      ["B2B invoices"], ["GSTIN of buyer", "Buyer", "Invoice no.", "Date", "Invoice value", "Place of supply", "Rate", "Taxable", "IGST", "CGST", "SGST"],
      ...r.b2b.flatMap(({ b, t, party }) => t.byRate.map((x) => [party?.gstin, party?.name, b.number, dmy(b.date), t.total, `${party?.stateCode}-${party?.state}`, x.rate, x.taxable,
        t.interstate ? round2(x.tax) : 0, t.interstate ? 0 : round2(x.tax / 2), t.interstate ? 0 : round2(x.tax / 2)])),
      [], ["B2C (small) by place of supply"], ["Place of supply", "Rate", "Taxable", "Tax"],
      ...r.b2cs.map((x) => [x.state, x.rate, round2(x.taxable), round2(x.tax)]),
      [], ["HSN summary"], ["HSN", "UQC", "Total qty", "Taxable", "Rate", "Tax"],
      ...r.hsn.map((x) => [x.hsn, x.unit, x.qty, round2(x.taxable), x.rate, round2(x.tax)]),
    ];
    download(`gstr1-working-${month}.csv`, toCSV(rows), "text/csv");
  }

  const tabs: { v: Tab; label: string; icon: typeof Receipt }[] = [
    { v: "gst", label: "GST summary", icon: Receipt },
    { v: "register", label: "Sales register", icon: FileSpreadsheet },
    { v: "collections", label: "Collections", icon: Wallet },
    { v: "udhaar", label: "Udhaar ageing", icon: CalendarClock },
  ];

  return (
    <div>
      <PageHeader title={tx("Reports")} sub={tx("From your tax invoices and payments. Estimates and cancelled bills are not counted.")}
        actions={<>
          <select id="rep-month" className="field w-auto bg-white" value={month} onChange={(e) => setMonth(e.target.value)} aria-label={tx("Month")}>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <Button variant="secondary" onClick={() => window.print()} className="no-print"><Printer size={16} />{tx("PDF")}</Button>
        </>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label={tx("Sales, {month}", { month: label })} value={money0(r.total)} sub={`${tx("{n} tax invoices", { n: r.inv.length })}${r.cancelled ? ` · ${tx("{n} cancelled", { n: r.cancelled })}` : ""}`} tone="teal" icon={<IndianRupee size={16} />} />
        <Stat label={tx("GST to pay")} value={money0(r.cgst + r.sgst + r.igst)} sub={`CGST ${money0(r.cgst)} · SGST ${money0(r.sgst)} · IGST ${money0(r.igst)}`} tone="violet" icon={<Receipt size={16} />} />
        <Stat label={tx("Collected")} value={money0(r.pays.reduce((a, p) => a + p.amount, 0))} sub={tx("{n} payments", { n: r.pays.length })} tone="ok" icon={<Wallet size={16} />} />
        <Stat label={tx("Udhaar now")} value={money0(age.total)} sub={tx("{n} customers", { n: owing.length })} tone="bad" icon={<CalendarClock size={16} />} />
      </div>

      <div className="no-print mt-5 flex gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button key={t.v} onClick={() => setTab(t.v)} className={cls("inline-flex items-center gap-2 h-10 px-4 rounded-xl font-semibold text-sm whitespace-nowrap border", tab === t.v ? "bg-navy text-white border-navy" : "bg-white border-line hover:bg-soft")}>
            <t.icon size={16} />{tx(t.label)}
          </button>
        ))}
      </div>

      <div className="print-area mt-4">
        <div className="hidden print:block mb-4"><p className="text-lg font-bold">{state.business.name} · GSTIN {state.business.gstin}</p><p>{tabs.find((t) => t.v === tab)?.label}, {label}</p></div>

        {tab === "gst" && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 no-print">
              {[["GSTR-1 (sales details)", due.gstr1], ["GSTR-3B (tax payment)", due.gstr3b]].map(([name, d]) => {
                const left = Math.round((new Date(d + "T00:00:00").getTime() - new Date(today + "T00:00:00").getTime()) / 86_400_000);
                return (
                  <div key={name} className="rounded-2xl bg-white border border-line shadow-card p-4 flex items-center gap-3">
                    <span className={cls("size-10 rounded-xl grid place-items-center", left < 0 ? "bg-soft text-mute" : left <= 5 ? "bg-bad-50 text-bad" : "bg-teal-50 text-teal-dark")}><CalendarClock size={18} /></span>
                    <div className="flex-1"><p className="font-semibold">{tx(name)}</p><p className="text-sm text-mute">{tx("Due")} {dmy(d)}</p></div>
                    <Pill tone={left < 0 ? "gray" : left <= 5 ? "bad" : "teal"}>{left < 0 ? tx("Past") : left === 0 ? tx("Today") : tx("{n} days left", { n: left })}</Pill>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="p-5">
                <p className="font-bold">{tx("Tax by GST rate")}</p>
                <table className="w-full text-sm tnum mt-3">
                  <thead className="text-mute text-xs"><tr><th className="text-left py-2 font-semibold">{tx("Rate")}</th><th className="text-right py-2 font-semibold">{tx("Taxable")}</th><th className="text-right py-2 font-semibold">{tx("Tax")}</th></tr></thead>
                  <tbody>
                    {r.rates.map(([rate, v]) => <tr key={rate} className="border-t border-line"><td className="py-2">{rate}%</td><td className="py-2 text-right">{money(v.taxable)}</td><td className="py-2 text-right">{money(v.tax)}</td></tr>)}
                    <tr className="border-t-2 border-navy font-bold"><td className="py-2">{tx("Total")}</td><td className="py-2 text-right">{money(r.taxable)}</td><td className="py-2 text-right">{money(r.cgst + r.sgst + r.igst)}</td></tr>
                  </tbody>
                </table>
              </Card>
              <Card className="p-5">
                <p className="font-bold">{tx("B2B and B2C")}</p>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div className="rounded-xl bg-soft p-4"><p className="text-sm text-mute">{tx("B2B (buyer has GSTIN)")}</p><p className="text-xl font-bold tnum">{money0(r.b2bTaxable)}</p><p className="text-xs text-mute">{tx("{n} invoices", { n: r.b2b.length })}</p></div>
                  <div className="rounded-xl bg-soft p-4"><p className="text-sm text-mute">{tx("B2C (no GSTIN)")}</p><p className="text-xl font-bold tnum">{money0(r.b2cTaxable)}</p><p className="text-xs text-mute">{tx("{n} invoices", { n: r.b2c.length })}</p></div>
                </div>
                <div className="flex flex-wrap gap-2 mt-4 no-print">
                  <Button onClick={exportGstr1}><Download size={16} />{tx("GSTR-1 working (Excel)")}</Button>
                  {tallyOk && <Button variant="secondary" onClick={() => download(`tally-${month}.xml`, tallyExport(state, { masters: true, sales: true, receipts: true, from: `${month}-01`, to: `${month}-31` }).xml, "application/xml")}><Download size={16} />{tx("Tally XML")}</Button>}
                </div>
                <p className="text-xs text-mute mt-3">{tx("Share this with your accountant for GSTR-1 and GSTR-3B. Check figures before filing.")}</p>
              </Card>
            </div>

            <Card className="overflow-hidden">
              <p className="font-bold p-5 pb-3">{tx("HSN summary")}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm tnum min-w-[560px]">
                  <thead className="text-mute text-xs bg-soft"><tr>{["HSN", "Unit", "Qty", "Rate", "Taxable", "Tax"].map((h, i) => <th key={h} className={`p-3 font-semibold ${i > 1 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                  <tbody>{r.hsn.map((x) => <tr key={x.hsn + x.rate} className="border-t border-line"><td className="p-3 font-semibold">{x.hsn}</td><td className="p-3">{x.unit}</td><td className="p-3 text-right">{x.qty}</td><td className="p-3 text-right">{x.rate}%</td><td className="p-3 text-right">{money(x.taxable)}</td><td className="p-3 text-right">{money(x.tax)}</td></tr>)}</tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {tab === "register" && (
          <Card className="overflow-hidden">
            <div className="p-5 pb-3 flex items-center justify-between gap-3">
              <p className="font-bold">{tx("Sales register")} · {tx("{n} invoices", { n: r.inv.length })}</p>
              <Button variant="secondary" className="no-print" onClick={() => download(`sales-register-${month}.csv`, toCSV([
                ["Date", "Invoice", "Customer", "GSTIN", "Taxable", "CGST", "SGST", "IGST", "Round off", "Total"],
                ...r.inv.map(({ b, t, party }) => [dmy(b.date), b.number, party?.name, party?.gstin, t.taxable, t.cgst, t.sgst, t.igst, t.roundOff, t.total]),
              ]), "text/csv")}><Download size={16} />{tx("Excel")}</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tnum min-w-[760px]">
                <thead className="text-mute text-xs bg-soft"><tr>{["Date", "Invoice", "Customer", "Taxable", "CGST", "SGST", "IGST", "Total"].map((h, i) => <th key={h} className={`p-3 font-semibold ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                <tbody>
                  {r.inv.map(({ b, t, party }) => (
                    <tr key={b.id} className="border-t border-line">
                      <td className="p-3 whitespace-nowrap">{dmy(b.date)}</td>
                      <td className="p-3 whitespace-nowrap font-semibold"><Link href={`/app/bills/${b.id}`} className="hover:underline">{b.number}</Link></td>
                      <td className="p-3">{party?.name}</td>
                      <td className="p-3 text-right">{money(t.taxable)}</td><td className="p-3 text-right">{money(t.cgst)}</td><td className="p-3 text-right">{money(t.sgst)}</td>
                      <td className="p-3 text-right">{money(t.igst)}</td><td className="p-3 text-right font-semibold">{money(t.total)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-navy font-bold"><td className="p-3" colSpan={3}>{tx("Total")}</td><td className="p-3 text-right">{money(r.taxable)}</td><td className="p-3 text-right">{money(r.cgst)}</td><td className="p-3 text-right">{money(r.sgst)}</td><td className="p-3 text-right">{money(r.igst)}</td><td className="p-3 text-right">{money(r.total)}</td></tr>
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {tab === "collections" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {r.byMode.map((m) => (
                <Card key={m.v} className="p-4"><div className="flex items-center gap-2 text-mute text-sm font-semibold"><m.icon size={16} />{tx(m.label)}</div><p className="text-xl font-bold tnum mt-1">{money0(m.total)}</p><p className="text-xs text-mute">{m.n} payments</p></Card>
              ))}
            </div>
            <Card className="overflow-hidden">
              <div className="p-5 pb-3 flex items-center justify-between gap-3">
                <p className="font-bold">Money received · {label}</p>
                <Button variant="secondary" className="no-print" onClick={() => download(`collections-${month}.csv`, toCSV([
                  ["Date", "Customer", "Mode", "Against bill", "Note", "Amount"],
                  ...r.pays.map((p) => [dmy(p.date), state.parties.find((x) => x.id === p.partyId)?.name, p.mode, state.bills.find((b) => b.id === p.billId)?.number, p.note, p.amount]),
                ]), "text/csv")}><Download size={16} />{tx("Excel")}</Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm tnum min-w-[560px]">
                  <thead className="text-mute text-xs bg-soft"><tr>{["Date", "Customer", "Mode", "Bill", "Amount"].map((h, i) => <th key={h} className={`p-3 font-semibold ${i === 4 ? "text-right" : "text-left"}`}>{tx(h)}</th>)}</tr></thead>
                  <tbody>{r.pays.map((p) => (
                    <tr key={p.id} className="border-t border-line">
                      <td className="p-3 whitespace-nowrap">{dmy(p.date)}</td><td className="p-3">{state.parties.find((x) => x.id === p.partyId)?.name}</td>
                      <td className="p-3">{tx(MODES.find((m) => m.v === p.mode)?.label ?? "")}</td><td className="p-3">{state.bills.find((b) => b.id === p.billId)?.number ?? "—"}</td>
                      <td className="p-3 text-right font-semibold text-ok">{money(p.amount)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {tab === "udhaar" && (
          <Card className="overflow-hidden">
            <div className="p-5 pb-3 flex items-center justify-between gap-3">
              <p className="font-bold">Udhaar by customer, as on {dmy(today)}</p>
              <Button variant="secondary" className="no-print" onClick={() => download(`udhaar-ageing-${today}.csv`, toCSV([
                ["Customer", "Phone", "0-30 days", "31-60 days", "60+ days", "Total", "Overdue"],
                ...owing.map((l) => { const a = ageing([l]); return [l.party.name, l.party.phone, round2(a.b0_30), round2(a.b31_60), round2(a.b60), round2(l.balance), round2(l.overdue)]; }),
              ]), "text/csv")}><Download size={16} />{tx("Excel")}</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tnum min-w-[620px]">
                <thead className="text-mute text-xs bg-soft"><tr>{["Customer", "0–30 days", "31–60 days", "60+ days", "Total"].map((h, i) => <th key={h} className={`p-3 font-semibold ${i ? "text-right" : "text-left"}`}>{tx(h)}</th>)}</tr></thead>
                <tbody>
                  {owing.map((l) => { const a = ageing([l]); return (
                    <tr key={l.party.id} className="border-t border-line">
                      <td className="p-3"><Link href={`/app/parties/${l.party.id}`} className="font-semibold hover:underline">{l.party.name}</Link></td>
                      <td className="p-3 text-right">{a.b0_30 ? money0(a.b0_30) : ""}</td><td className="p-3 text-right text-warn">{a.b31_60 ? money0(a.b31_60) : ""}</td>
                      <td className="p-3 text-right text-bad">{a.b60 ? money0(a.b60) : ""}</td><td className="p-3 text-right font-bold">{money0(l.balance)}</td>
                    </tr>
                  ); })}
                  <tr className="border-t-2 border-navy font-bold"><td className="p-3">{tx("Total")}</td><td className="p-3 text-right">{money0(age.b0_30)}</td><td className="p-3 text-right">{money0(age.b31_60)}</td><td className="p-3 text-right">{money0(age.b60)}</td><td className="p-3 text-right">{money0(age.total)}</td></tr>
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
