"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, Plus, Receipt, Search } from "lucide-react";
import { Button, Card, Empty, LinkButton, PageHeader, Pill, cls } from "@/components/ui";
import { billsCSV, download } from "@/lib/export";
import { billTotals, money } from "@/lib/gst";
import { useStore } from "@/lib/store";

const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function Bills() {
  const { state } = useStore();
  const [type, setType] = useState<"all" | "invoice" | "estimate">("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.bills
      .filter((b) => type === "all" || b.type === type)
      .map((b) => ({ b, party: state.parties.find((p) => p.id === b.partyId), t: billTotals(b, state.business, state.parties) }))
      .filter(({ b, party, t }) => !s || b.number.toLowerCase().includes(s) || party?.name.toLowerCase().includes(s) || String(t.total).includes(s));
  }, [state, type, q]);

  const sum = rows.filter((r) => r.b.status === "final" && r.b.type === "invoice").reduce((a, r) => a + r.t.total, 0);

  return (
    <div>
      <PageHeader title="Bills" sub={`${rows.length} bills shown · invoices total ${money(sum)}`}
        actions={<>
          <Button variant="secondary" onClick={() => download("parchipe-bills.csv", billsCSV(rows.map((r) => r.b), state.business, state.parties), "text/csv")}><Download size={16} />Export Excel (CSV)</Button>
          <LinkButton href="/app/bills/new"><Plus size={16} />New bill</LinkButton>
        </>} />
      <Card>
        <div className="p-4 flex flex-wrap gap-3 border-b border-line">
          <div className="flex rounded-[10px] border border-line overflow-hidden text-sm font-semibold">
            {(["all", "invoice", "estimate"] as const).map((v) => (
              <button key={v} onClick={() => setType(v)} className={cls("px-4 h-10", type === v ? "bg-navy text-white" : "hover:bg-soft")}>{v === "all" ? "All" : v === "invoice" ? "Tax invoices" : "Estimates"}</button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input id="bills-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number, party or amount" className="field pl-9" />
          </div>
        </div>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tnum">
              <thead className="text-mute text-xs bg-soft"><tr>
                <th className="text-left p-3 font-semibold">Number</th><th className="text-left p-3 font-semibold">Party</th><th className="text-left p-3 font-semibold">Date</th>
                <th className="text-left p-3 font-semibold">Type</th><th className="text-right p-3 font-semibold">GST</th><th className="text-right p-3 font-semibold">Total</th></tr></thead>
              <tbody>
                {rows.map(({ b, party, t }) => (
                  <tr key={b.id} className={cls("border-t border-line hover:bg-soft", b.status === "cancelled" && "opacity-60")}>
                    <td className="p-3 font-semibold whitespace-nowrap"><Link href={`/app/bills/${b.id}`} className="hover:underline">{b.number}</Link></td>
                    <td className="p-3">{party?.name}</td>
                    <td className="p-3 whitespace-nowrap">{fmt(b.date)}</td>
                    <td className="p-3">{b.status === "cancelled" ? <Pill tone="bad">Cancelled</Pill> : <Pill tone={b.type === "invoice" ? "teal" : "gray"}>{b.type === "invoice" ? "Tax invoice" : b.convertedTo ? "Estimate · converted" : "Estimate"}</Pill>}</td>
                    <td className="p-3 text-right whitespace-nowrap">{money(t.cgst + t.sgst + t.igst)}</td>
                    <td className="p-3 text-right font-semibold whitespace-nowrap">{money(t.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty icon={<Receipt />} title="No bills match" sub="Try another search or filter." />}
      </Card>
    </div>
  );
}
