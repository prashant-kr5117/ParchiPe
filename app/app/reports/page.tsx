"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button, Card, PageHeader, Stat } from "@/components/ui";
import { download, toCSV } from "@/lib/export";
import { billTotals, money, money0 } from "@/lib/gst";
import { useStore } from "@/lib/store";

export default function Reports() {
  const { state } = useStore();
  const months = useMemo(() => [...new Set(state.bills.map((b) => b.date.slice(0, 7)))].sort().reverse(), [state.bills]);
  const [month, setMonth] = useState(months[0] ?? "");

  const r = useMemo(() => {
    const inv = state.bills.filter((b) => b.type === "invoice" && b.status === "final" && b.date.startsWith(month))
      .map((b) => ({ b, t: billTotals(b, state.business, state.parties), party: state.parties.find((p) => p.id === b.partyId) }))
      .sort((a, b) => a.b.date.localeCompare(b.b.date));
    const sum = (k: "taxable" | "cgst" | "sgst" | "igst" | "total") => inv.reduce((a, x) => a + x.t[k], 0);
    const rates = new Map<number, { taxable: number; tax: number }>();
    inv.forEach(({ t }) => t.byRate.forEach((x) => { const e = rates.get(x.rate) ?? { taxable: 0, tax: 0 }; e.taxable += x.taxable; e.tax += x.tax; rates.set(x.rate, e); }));
    const items = new Map<string, { qty: number; value: number }>();
    inv.forEach(({ b }) => b.lines.forEach((l) => { const e = items.get(l.name) ?? { qty: 0, value: 0 }; e.qty += l.qty; e.value += l.qty * l.rate; items.set(l.name, e); }));
    const b2b = inv.filter((x) => x.party?.gstin), b2c = inv.filter((x) => !x.party?.gstin);
    return {
      inv, taxable: sum("taxable"), cgst: sum("cgst"), sgst: sum("sgst"), igst: sum("igst"), total: sum("total"),
      rates: [...rates.entries()].sort((a, b) => a[0] - b[0]),
      items: [...items.entries()].sort((a, b) => b[1].value - a[1].value),
      b2b: b2b.reduce((a, x) => a + x.t.taxable, 0), b2c: b2c.reduce((a, x) => a + x.t.taxable, 0),
    };
  }, [state, month]);

  const label = month ? new Date(month + "-01T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "";
  const itemMax = Math.max(...r.items.map((x) => x[1].value), 1);

  return (
    <div>
      <PageHeader title="Reports" sub="Sales register and GST summary from your tax invoices. Estimates and cancelled bills are not counted."
        actions={<>
          <select id="rep-month" className="field w-auto" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
            {months.map((m) => <option key={m} value={m}>{new Date(m + "-01T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</option>)}
          </select>
          <Button variant="secondary" onClick={() => download(`sales-register-${month}.csv`, toCSV([
            ["Date", "Invoice", "Party", "GSTIN", "Taxable", "CGST", "SGST", "IGST", "Total"],
            ...r.inv.map(({ b, t, party }) => [b.date, b.number, party?.name, party?.gstin, t.taxable, t.cgst, t.sgst, t.igst, t.total]),
          ]), "text/csv")}><Download size={16} />Export sales register</Button>
        </>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={`Sales, ${label}`} value={money0(r.total)} sub={`${r.inv.length} tax invoices`} tone="teal" />
        <Stat label="Taxable value" value={money0(r.taxable)} sub={`B2B ${money0(r.b2b)} · B2C ${money0(r.b2c)}`} />
        <Stat label="CGST + SGST" value={money0(r.cgst + r.sgst)} sub="Same-state sales" tone="ok" />
        <Stat label="IGST" value={money0(r.igst)} sub="Other-state sales" tone="warn" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mt-5">
        <Card className="p-5">
          <p className="font-bold">GST summary by rate</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tnum mt-3">
              <thead className="text-mute text-xs"><tr><th className="text-left py-2 font-semibold">Rate</th><th className="text-right py-2 font-semibold">Taxable</th><th className="text-right py-2 font-semibold">Tax</th></tr></thead>
              <tbody>
                {r.rates.map(([rate, v]) => <tr key={rate} className="border-t border-line"><td className="py-2">{rate}%</td><td className="py-2 text-right">{money(v.taxable)}</td><td className="py-2 text-right">{money(v.tax)}</td></tr>)}
                <tr className="border-t-2 border-navy font-bold"><td className="py-2">Total</td><td className="py-2 text-right">{money(r.taxable)}</td><td className="py-2 text-right">{money(r.cgst + r.sgst + r.igst)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-mute mt-3">Use this with your accountant for GSTR-1 and GSTR-3B. Direct filing is planned for a later phase.</p>
        </Card>
        <Card className="p-5">
          <p className="font-bold">Item-wise sales</p>
          <ul className="mt-4 space-y-3">
            {r.items.slice(0, 8).map(([name, v]) => (
              <li key={name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4">
                <span className="text-sm truncate">{name} <span className="text-mute">· {v.qty} units</span></span>
                <span className="text-sm tnum font-semibold whitespace-nowrap">{money0(v.value)}</span>
                <div className="col-span-2 h-2 rounded-full bg-soft mt-1"><div className="h-full rounded-full bg-navy" style={{ width: `${(v.value / itemMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-5">
        <p className="font-bold p-5 pb-0">Sales register</p>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm tnum min-w-[720px]">
            <thead className="text-mute text-xs bg-soft"><tr>
              {["Date", "Invoice", "Party", "Taxable", "CGST", "SGST", "IGST", "Total"].map((h, i) => <th key={h} className={`p-3 font-semibold ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody>
              {r.inv.map(({ b, t, party }) => (
                <tr key={b.id} className="border-t border-line">
                  <td className="p-3 whitespace-nowrap">{b.date}</td><td className="p-3 whitespace-nowrap font-semibold">{b.number}</td><td className="p-3">{party?.name}</td>
                  <td className="p-3 text-right">{money(t.taxable)}</td><td className="p-3 text-right">{money(t.cgst)}</td><td className="p-3 text-right">{money(t.sgst)}</td>
                  <td className="p-3 text-right">{money(t.igst)}</td><td className="p-3 text-right font-semibold">{money(t.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
