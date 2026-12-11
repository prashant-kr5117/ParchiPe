"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Clock, FileText, IndianRupee, Plus, Receipt, ScanLine } from "lucide-react";
import { Card, LinkButton, MatchBadge, Pill, Stat } from "@/components/ui";
import { billTotals, money, money0 } from "@/lib/gst";
import { t } from "@/lib/i18n";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { EstimatePanel } from "@/components/EstimatePanel";

export default function Dashboard() {
  const { state } = useStore();
  const lang = state.lang;
  const today = todayISO();
  const month = today.slice(0, 7);

  const d = useMemo(() => {
    const final = state.bills.filter((b) => b.status === "final");
    const inv = final.filter((b) => b.type === "invoice");
    const withT = inv.map((b) => ({ b, t: billTotals(b, state.business, state.parties) }));
    const monthT = withT.filter((x) => x.b.date.startsWith(month));
    const todayT = withT.filter((x) => x.b.date === today);
    const gst = monthT.reduce((a, x) => a + x.t.cgst + x.t.sgst + x.t.igst, 0);
    const sales = monthT.reduce((a, x) => a + x.t.total, 0);
    const openEst = final.filter((b) => b.type === "estimate" && !b.convertedTo);

    const received = state.docs.length;
    const read = state.docs.filter((x) => x.status !== "processing").length;
    const review = state.docs.filter((x) => x.status === "review");
    const billed = state.docs.filter((x) => x.status === "billed").length;

    const itemTotals = new Map<string, number>();
    monthT.forEach(({ b }) => b.lines.forEach((l) => itemTotals.set(l.name, (itemTotals.get(l.name) ?? 0) + l.qty * l.rate)));
    const topItems = [...itemTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const partyTotals = new Map<string, number>();
    monthT.forEach(({ b, t }) => partyTotals.set(b.partyId, (partyTotals.get(b.partyId) ?? 0) + t.total));
    const topParties = [...partyTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, v]) => [state.parties.find((p) => p.id === id)?.name ?? "—", v] as const);

    // last 14 days of sales
    const days = Array.from({ length: 14 }, (_, i) => {
      const dt = new Date(); dt.setDate(dt.getDate() - (13 - i));
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      return { key, label: dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), v: withT.filter((x) => x.b.date === key).reduce((a, x) => a + x.t.total, 0) };
    });

    return { sales, gst, todayCount: todayT.length, todaySales: todayT.reduce((a, x) => a + x.t.total, 0), monthCount: monthT.length, openEst, received, read, review, billed, topItems, topParties, days };
  }, [state, month, today]);

  const max = Math.max(...d.days.map((x) => x.v), 1);
  const topMax = Math.max(...d.topItems.map((x) => x[1]), 1);
  const hour = new Date().getHours();
  const hello = lang === "hi" ? "नमस्ते" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const pipeline = [
    { label: t(lang, "received"), v: d.received, href: "/app/documents" },
    { label: t(lang, "read"), v: d.read, href: "/app/documents" },
    { label: t(lang, "matched"), v: d.read, href: "/app/documents" },
    { label: t(lang, "awaiting"), v: d.review.length, href: "/app/documents?status=review", hot: true },
    { label: t(lang, "billed"), v: d.billed, href: "/app/documents?status=billed" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[30px] sm:text-[36px] font-bold tracking-tight leading-tight">{hello}, {state.members[0]?.name.split(" ")[0]}</h1>
          <p className="text-mute mt-1">{state.business.name}: <b className="text-ink">{d.review.length}</b> {t(lang, "waiting")}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href="/app/bills/new" variant="secondary"><Plus size={16} />{t(lang, "newBill")}</LinkButton>
          <LinkButton href="/app/capture"><ScanLine size={16} />{t(lang, "capture")}</LinkButton>
        </div>
      </div>

      <div className="rounded-2xl bg-navy text-white overflow-x-auto">
        <ol className="grid grid-cols-5 min-w-[640px]">
          {pipeline.map((p, i) => (
            <li key={p.label}>
              <Link href={p.href} className={`block p-5 h-full hover:bg-white/5 ${i ? "border-l border-white/10" : ""} ${p.hot ? "bg-white/10" : ""}`}>
                <p className="text-sm text-white/70 font-medium">{p.label}</p>
                <p className={`text-[32px] font-bold tnum mt-1 ${p.hot ? "text-amber-300" : ""}`}>{p.v}</p>
                <div className="h-1.5 rounded-full bg-white/10 mt-2"><div className={`h-full rounded-full ${p.hot ? "bg-amber-300" : "bg-teal"}`} style={{ width: `${(p.v / Math.max(d.received, 1)) * 100}%` }} /></div>
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
        <Stat label="Sales this month" value={money0(d.sales)} sub={`${d.monthCount} tax invoices`} tone="teal" icon={<IndianRupee size={18} />} />
        <Stat label="GST collected" value={money0(d.gst)} sub="This month, all slabs" tone="navy" icon={<Receipt size={18} />} />
        <Stat label="Today" value={money0(d.todaySales)} sub={`${d.todayCount} ${d.todayCount === 1 ? "bill" : "bills"} made today`} tone="ok" icon={<Clock size={18} />} />
        <Stat label="Open estimates" value={String(d.openEst.length)} sub="Not yet made pakka" tone="warn" icon={<FileText size={18} />} />
      </div>

      <EstimatePanel />

      <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-5 mt-5">
        <Card className="p-5">
          <div className="flex justify-between items-baseline"><p className="font-bold">Sales, last 14 days</p><p className="text-sm text-mute">Tax invoices, incl. GST</p></div>
          <div className="mt-5 h-48 flex items-end gap-1.5">
            {d.days.map((x) => (
              <div key={x.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                <span className="text-[10px] text-mute tnum opacity-0 group-hover:opacity-100 whitespace-nowrap">{x.v ? money0(x.v) : ""}</span>
                <div className={`w-full rounded-t-md ${x.key === today ? "bg-teal" : "bg-navy/80"}`} style={{ height: `${(x.v / max) * 100}%`, minHeight: x.v ? 4 : 1 }} title={`${x.label}: ${money(x.v)}`} />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-xs text-mute mt-2"><span>{d.days[0].label}</span><span>Today</span></div>
        </Card>

        <Card className="p-5">
          <div className="flex justify-between items-center"><p className="font-bold">{t(lang, "awaiting")}</p><Link href="/app/documents?status=review" className="text-sm text-teal font-semibold">All</Link></div>
          <div className="mt-3 divide-y divide-line">
            {d.review.length ? d.review.slice(0, 4).map((doc) => {
              const worst = doc.lines.some((l) => l.status === "unmatched") ? "unmatched" : doc.lines.some((l) => l.status === "possible") ? "possible" : "exact";
              return (
                <Link key={doc.id} href={`/app/review/${doc.id}`} className="flex items-center gap-3 py-3 hover:bg-soft -mx-2 px-2 rounded-lg">
                  <span className="size-10 rounded-xl bg-paper border border-line grid place-items-center text-mute"><FileText size={18} /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{state.parties.find((p) => p.id === doc.partyId)?.name ?? doc.partyHint ?? doc.name}</p>
                    <p className="text-xs text-mute">{doc.lines.length} lines · {doc.lines.filter((l) => l.approved).length} approved</p>
                  </div>
                  <MatchBadge status={worst} />
                </Link>
              );
            }) : <p className="text-mute text-sm py-6 text-center">Nothing waiting. Well done.</p>}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 mt-5">
        <Card className="p-5 lg:col-span-2">
          <p className="font-bold">Top items this month</p>
          <ul className="mt-4 space-y-3">
            {d.topItems.map(([name, v]) => (
              <li key={name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 items-center">
                <span className="text-sm font-medium truncate">{name}</span>
                <span className="text-sm tnum font-semibold whitespace-nowrap">{money0(v)}</span>
                <div className="col-span-2 h-2 rounded-full bg-soft mt-1"><div className="h-full rounded-full bg-teal" style={{ width: `${(v / topMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <p className="font-bold">Top customers this month</p>
          <ul className="mt-3 divide-y divide-line">
            {d.topParties.map(([n, v]) => <li key={n} className="flex justify-between gap-3 py-2.5 text-sm"><span className="truncate">{n}</span><span className="tnum font-semibold whitespace-nowrap">{money0(v)}</span></li>)}
          </ul>
          <Link href="/app/reports" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-teal">Open reports <ArrowRight size={14} /></Link>
        </Card>
      </div>

      <Card className="p-5 mt-5">
        <div className="flex justify-between items-center"><p className="font-bold">Recent bills</p><Link href="/app/bills" className="text-sm text-teal font-semibold">All bills</Link></div>
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-sm tnum">
            <tbody>
              {state.bills.slice(0, 6).map((b) => {
                const tt = billTotals(b, state.business, state.parties);
                return (
                  <tr key={b.id} className="border-t border-line first:border-0">
                    <td className="py-2.5 pr-3 font-semibold whitespace-nowrap"><Link href={`/app/bills/${b.id}`} className="hover:underline">{b.number}</Link></td>
                    <td className="py-2.5 pr-3">{state.parties.find((p) => p.id === b.partyId)?.name}</td>
                    <td className="py-2.5 pr-3"><Pill tone={b.type === "invoice" ? "teal" : "gray"}>{b.type === "invoice" ? "Tax invoice" : "Estimate"}</Pill></td>
                    <td className="py-2.5 text-right font-semibold whitespace-nowrap">{money(tt.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
