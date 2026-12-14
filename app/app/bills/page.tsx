"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, Plus, Receipt, Search } from "lucide-react";
import { Avatar, Button, Card, Chips, Empty, LinkButton, PageHeader, Pill } from "@/components/ui";
import { billsCSV, download } from "@/lib/export";
import { billTotals, money, money0 } from "@/lib/gst";
import { ledgers } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";

type Filter = "all" | "invoice" | "unpaid" | "estimate";
const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function Bills() {
  const { state } = useStore();
  const hi = state.lang === "hi";
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const dueByBill = useMemo(() => {
    const m = new Map<string, { due: number; overdue: boolean }>();
    for (const l of ledgers(state, todayISO()).values()) for (const o of l.open) m.set(o.bill.id, { due: o.due, overdue: o.overdueDays > 0 });
    return m;
  }, [state]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.bills
      .filter((b) => filter === "all" || (filter === "unpaid" ? dueByBill.has(b.id) : b.type === filter))
      .map((b) => ({ b, party: state.parties.find((p) => p.id === b.partyId), t: billTotals(b, state.business, state.parties) }))
      .filter(({ b, party, t }) => !s || b.number.toLowerCase().includes(s) || party?.name.toLowerCase().includes(s) || String(t.total).includes(s));
  }, [state, filter, q, dueByBill]);

  const sum = rows.filter((r) => r.b.status === "final" && r.b.type === "invoice").reduce((a, r) => a + r.t.total, 0);

  // group by date for an easy-to-scan list
  const groups = useMemo(() => {
    const g = new Map<string, typeof rows>();
    rows.forEach((r) => g.set(r.b.date, [...(g.get(r.b.date) ?? []), r]));
    return [...g.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [rows]);

  return (
    <div>
      <PageHeader title={hi ? "बिल" : "Bills"} sub={`${rows.length} ${hi ? "बिल" : "bills"} · ${hi ? "टैक्स बिल कुल" : "tax invoices total"} ${money0(sum)}`}
        actions={<>
          <Button variant="secondary" onClick={() => download("parchipe-bills.csv", billsCSV(rows.map((r) => r.b), state.business, state.parties), "text/csv")}><Download size={16} />Excel</Button>
          <LinkButton href="/app/bills/new"><Plus size={16} />{hi ? "नया बिल" : "New bill"}</LinkButton>
        </>} />

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative sm:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input id="bills-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number, customer or amount" className="field pl-9 bg-white" />
        </div>
        <Chips<Filter> value={filter} onChange={setFilter} options={[
          { v: "all", label: hi ? "सभी" : "All" },
          { v: "invoice", label: hi ? "टैक्स बिल" : "Tax invoices" },
          { v: "unpaid", label: `${hi ? "बाकी" : "Unpaid"} ${dueByBill.size}` },
          { v: "estimate", label: hi ? "एस्टिमेट" : "Estimates" },
        ]} />
      </div>

      {groups.length ? groups.map(([date, list]) => (
        <div key={date} className="mt-5">
          <p className="text-[13px] font-bold text-mute mb-2 px-1">{date === todayISO() ? (hi ? "आज" : "Today") : fmt(date)}</p>
          <Card>
            <ul className="divide-y divide-line">
              {list.map(({ b, party, t }) => {
                const d = dueByBill.get(b.id);
                return (
                  <li key={b.id}>
                    <Link href={`/app/bills/${b.id}`} className={`p-4 flex items-center gap-3 hover:bg-soft ${b.status === "cancelled" ? "opacity-60" : ""}`}>
                      <Avatar name={party?.name ?? "?"} tone={b.type === "invoice" ? "teal" : "violet"} />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{party?.name}</p>
                        <p className="text-[13px] text-mute truncate">{b.number} · {b.type === "invoice" ? "Tax invoice" : "Estimate"} · {b.lines.length} items</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold tnum whitespace-nowrap">{money(t.total)}</p>
                        <div className="mt-0.5">
                          {b.status === "cancelled" ? <Pill tone="gray">Cancelled</Pill>
                            : b.type === "estimate" ? <Pill tone={b.convertedTo ? "ok" : b.estStatus === "lost" ? "bad" : "violet"}>{b.convertedTo ? "Won" : b.estStatus === "lost" ? "Lost" : b.estStatus === "sent" ? "Sent" : b.estStatus === "accepted" ? "Accepted" : "Draft"}</Pill>
                            : d ? <Pill tone={d.overdue ? "bad" : "warn"}>{money0(d.due)} due</Pill> : <Pill tone="ok">Paid</Pill>}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )) : <Card className="mt-4"><Empty icon={<Receipt />} title="No bills match" sub="Try another search or filter." /></Card>}
    </div>
  );
}
