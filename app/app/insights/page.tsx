"use client";

import Link from "next/link";
import { useMemo } from "react";
import { HelpCircle, PackageSearch, ThumbsDown, TrendingDown, TrendingUp, Trophy } from "lucide-react";
import { Avatar, Card, PageHeader, Pill, Stat, cls } from "@/components/ui";
import { billTotals, money0 } from "@/lib/gst";
import { KIND_LABEL } from "@/lib/labels";
import { addDays, daysBetween } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { tx } from "@/lib/tx";

export default function Insights() {
  const { state } = useStore();
  const today = todayISO();

  const d = useMemo(() => {
    const final = state.bills.filter((b) => b.status === "final");
    const tot = (b: (typeof final)[number]) => billTotals(b, state.business, state.parties).total;
    const inv = final.filter((b) => b.type === "invoice");

    // 8 weeks of sales, oldest first
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const end = addDays(today, -7 * (7 - i));
      const start = addDays(end, -6);
      const v = inv.filter((b) => b.date >= start && b.date <= end).reduce((a, b) => a + tot(b), 0);
      return { start, end, v, label: new Date(start + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) };
    });
    const thisW = weeks[7].v, lastW = weeks[6].v;

    // estimates: quoted vs won vs lost
    const est = final.filter((b) => b.type === "estimate");
    const won = est.filter((b) => b.convertedTo || b.estStatus === "accepted");
    const lost = est.filter((b) => b.estStatus === "lost");
    const open = est.filter((b) => !b.convertedTo && b.estStatus !== "lost" && b.estStatus !== "accepted");
    const reasons = new Map<string, { n: number; v: number }>();
    lost.forEach((b) => { const k = b.lostReason ?? "No reason noted"; const e = reasons.get(k) ?? { n: 0, v: 0 }; e.n++; e.v += tot(b); reasons.set(k, e); });

    // items and brands
    const items = new Map<string, { name: string; qty: number; v: number; itemId?: string }>();
    inv.forEach((b) => b.lines.forEach((l) => { const k = l.itemId ?? l.name; const e = items.get(k) ?? { name: l.name, qty: 0, v: 0, itemId: l.itemId }; e.qty += l.qty; e.v += l.qty * l.rate; items.set(k, e); }));
    const brands = new Map<string, number>();
    items.forEach((x) => { const br = state.items.find((i) => i.id === x.itemId)?.brand ?? "Other"; brands.set(br, (brands.get(br) ?? 0) + x.v); });

    // customers, and by customer type
    const cust = new Map<string, number>();
    inv.forEach((b) => cust.set(b.partyId, (cust.get(b.partyId) ?? 0) + tot(b)));
    const kinds = new Map<string, number>();
    cust.forEach((v, id) => { const k = state.parties.find((p) => p.id === id)?.kind ?? "retail"; kinds.set(k, (kinds.get(k) ?? 0) + v); });

    // demand you could not serve: lines nobody could match, and out-of-stock items asked for on parchis
    const asked = new Map<string, { text: string; n: number; why: string }>();
    state.docs.forEach((doc) => doc.lines.forEach((l) => {
      if (l.status === "unmatched") {
        const k = l.raw.trim().toLowerCase();
        const e = asked.get(k) ?? { text: l.raw.trim(), n: 0, why: "Not in your item list" };
        e.n++; asked.set(k, e);
      } else if (l.itemId) {
        const it = state.items.find((i) => i.id === l.itemId);
        if (it && it.stock !== undefined && it.stock <= 0) {
          const e = asked.get(it.id) ?? { text: it.name, n: 0, why: "Out of stock" };
          e.n++; asked.set(it.id, e);
        }
      }
    }));
    lost.filter((b) => b.lostReason === "Item not in stock").forEach((b) => b.lines.forEach((l) => {
      const it = state.items.find((i) => i.id === l.itemId);
      if (it && (it.stock ?? 1) <= (it.lowStock ?? 0)) { const e = asked.get(it.id) ?? { text: it.name, n: 0, why: "Lost an estimate: not in stock" }; e.n++; asked.set(it.id, e); }
    }));

    // reminders that brought money back (payment within 7 days of a reminder)
    let recovered = 0;
    state.payments.forEach((p) => {
      const hit = state.reminders.some((r) => r.partyId === p.partyId && daysBetween(r.at.slice(0, 10), p.date) >= 0 && daysBetween(r.at.slice(0, 10), p.date) <= 7);
      if (hit) recovered += p.amount;
    });

    return {
      weeks, thisW, lastW,
      est: { n: est.length, v: est.reduce((a, b) => a + tot(b), 0), won: won.length, wonV: won.reduce((a, b) => a + tot(b), 0), lost: lost.length, lostV: lost.reduce((a, b) => a + tot(b), 0), open: open.length },
      reasons: [...reasons.entries()].sort((a, b) => b[1].v - a[1].v),
      items: [...items.values()].sort((a, b) => b.v - a.v).slice(0, 8),
      brands: [...brands.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
      cust: [...cust.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => ({ p: state.parties.find((x) => x.id === id)!, v })).filter((x) => x.p),
      kinds: [...kinds.entries()].sort((a, b) => b[1] - a[1]),
      asked: [...asked.values()].sort((a, b) => b.n - a.n).slice(0, 8),
      recovered,
    };
  }, [state, today]);

  const max = Math.max(...d.weeks.map((w) => w.v), 1);
  const change = d.lastW ? Math.round(((d.thisW - d.lastW) / d.lastW) * 100) : 0;
  const winRate = d.est.won + d.est.lost ? Math.round((d.est.won / (d.est.won + d.est.lost)) * 100) : 0;
  const itemMax = Math.max(...d.items.map((x) => x.v), 1);
  const brandMax = Math.max(...d.brands.map((x) => x[1]), 1);
  const kindTotal = d.kinds.reduce((a, x) => a + x[1], 0) || 1;

  return (
    <div className="space-y-5">
      <PageHeader title={tx("Insights")} sub={tx("What is selling, which estimates you win or lose, and what customers ask for that you don't have.")} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label={tx("Sales this week")} value={money0(d.thisW)} sub={<span className={change >= 0 ? "text-ok font-semibold" : "text-bad font-semibold"}>{change >= 0 ? "▲" : "▼"} {tx("{n}% vs last week", { n: Math.abs(change) })}</span>} tone="teal" icon={change >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />} />
        <Stat label={tx("Estimates won")} value={`${winRate}%`} sub={tx("{w} won · {l} lost · {o} open", { w: d.est.won, l: d.est.lost, o: d.est.open })} tone="ok" icon={<Trophy size={16} />} />
        <Stat label={tx("Value lost on estimates")} value={money0(d.est.lostV)} sub={d.reasons[0] ? `${tx("Top reason:")} ${tx(d.reasons[0][0])}` : tx("None lost")} tone="bad" icon={<ThumbsDown size={16} />} />
        <Stat label={tx("Recovered after reminders")} value={money0(d.recovered)} sub={tx("Paid within 7 days of a reminder")} tone="violet" icon={<TrendingUp size={16} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5">
        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("Sales, last 8 weeks")}</p>
          <div className="mt-6 h-48 flex items-end gap-3">
            {d.weeks.map((w, i) => (
              <div key={w.start} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[11px] text-mute tnum">{w.v >= 1000 ? `${Math.round(w.v / 1000)}k` : Math.round(w.v)}</span>
                <div className={cls("w-full rounded-lg", i === 7 ? "bg-teal" : "bg-teal-100")} style={{ height: `${(w.v / max) * 100}%`, minHeight: 4 }} title={`${w.label}: ${money0(w.v)}`} />
              </div>
            ))}
          </div>
          <div className="flex gap-3 mt-2">{d.weeks.map((w) => <span key={w.start} className="flex-1 text-center text-[10px] text-mute">{w.label}</span>)}</div>
        </Card>

        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("Why estimates were lost")}</p>
          {d.reasons.length ? (
            <ul className="mt-3 space-y-3">
              {d.reasons.map(([why, x]) => (
                <li key={why}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{tx(why)}</span><span className="tnum font-semibold">{money0(x.v)} <span className="text-mute font-normal">· {x.n}</span></span></div>
                  <div className="h-2 rounded-full bg-soft mt-1"><div className="h-full rounded-full bg-bad/70" style={{ width: `${(x.v / (d.est.lostV || 1)) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-mute text-sm mt-3">{tx("No lost estimates yet. Mark estimates as lost with a reason to see this.")}</p>}
          <div className="mt-5 pt-4 border-t border-line grid grid-cols-3 text-center text-sm">
            <div><p className="text-mute">{tx("Quoted")}</p><p className="font-bold tnum">{money0(d.est.v)}</p></div>
            <div><p className="text-mute">{tx("Won")}</p><p className="font-bold tnum text-ok">{money0(d.est.wonV)}</p></div>
            <div><p className="text-mute">{tx("Lost")}</p><p className="font-bold tnum text-bad">{money0(d.est.lostV)}</p></div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("Top items")}</p>
          <ul className="mt-4 space-y-3">
            {d.items.map((x) => (
              <li key={x.name}>
                <div className="flex justify-between gap-3 text-sm"><span className="truncate">{x.name} <span className="text-mute">· {tx("{n} sold", { n: x.qty })}</span></span><span className="tnum font-semibold whitespace-nowrap">{money0(x.v)}</span></div>
                <div className="h-2 rounded-full bg-soft mt-1"><div className="h-full rounded-full bg-teal" style={{ width: `${(x.v / itemMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("Top brands")}</p>
          <ul className="mt-4 space-y-3">
            {d.brands.map(([b, v]) => (
              <li key={b}>
                <div className="flex justify-between text-sm"><span className="font-medium">{b}</span><span className="tnum font-semibold">{money0(v)}</span></div>
                <div className="h-2 rounded-full bg-soft mt-1"><div className="h-full rounded-full bg-violet" style={{ width: `${(v / brandMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("Best customers")}</p>
          <ul className="mt-2">
            {d.cust.map(({ p, v }, i) => (
              <li key={p.id}>
                <Link href={`/app/parties/${p.id}`} className="flex items-center gap-3 py-2.5 rounded-xl hover:bg-soft px-2 -mx-2">
                  <span className="w-5 text-sm font-bold text-mute">{i + 1}</span>
                  <Avatar name={p.name} size={36} />
                  <div className="flex-1 min-w-0"><p className="font-semibold truncate">{p.name}</p><p className="text-xs text-mute">{tx(KIND_LABEL[p.kind ?? "retail"])}{p.city ? ` · ${p.city}` : ""}</p></div>
                  <span className="tnum font-semibold">{money0(v)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 pt-4 border-t border-line">
            <p className="text-sm font-semibold text-mute mb-2">{tx("Sales by customer type")}</p>
            <div className="h-3 rounded-full overflow-hidden flex bg-soft">
              {d.kinds.map(([k, v], i) => <div key={k} className={["bg-teal", "bg-violet", "bg-warn", "bg-navy", "bg-ok", "bg-bad"][i % 6]} style={{ width: `${(v / kindTotal) * 100}%` }} title={`${KIND_LABEL[k as keyof typeof KIND_LABEL] ?? k}: ${money0(v)}`} />)}
            </div>
            <div className="flex flex-wrap gap-3 mt-2 text-xs">
              {d.kinds.map(([k, v], i) => <span key={k} className="inline-flex items-center gap-1.5"><span className={cls("size-2.5 rounded-full", ["bg-teal", "bg-violet", "bg-warn", "bg-navy", "bg-ok", "bg-bad"][i % 6])} />{KIND_LABEL[k as keyof typeof KIND_LABEL] ?? k} {Math.round((v / kindTotal) * 100)}%</span>)}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2"><PackageSearch size={18} className="text-warn" /><p className="font-bold text-[17px]">{tx("Asked for, but you didn't have it")}</p></div>
          <p className="text-sm text-mute mt-1">{tx("From scanned parchis: lines that matched nothing, and items that were out of stock. Stock these to stop losing sales.")}</p>
          {d.asked.length ? (
            <ul className="mt-3 divide-y divide-line">
              {d.asked.map((x) => (
                <li key={x.text} className="py-2.5 flex items-center gap-3">
                  <span className="font-hand text-[16px] flex-1 truncate">{x.text}</span>
                  <Pill tone={x.why === "Out of stock" ? "bad" : "warn"}>{x.why}</Pill>
                  <span className="text-sm tnum text-mute w-10 text-right">×{x.n}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-mute text-sm mt-4 flex items-center gap-2"><HelpCircle size={16} />{tx("Nothing yet. This fills up as you scan parchis.")}</p>}
        </Card>
      </div>
    </div>
  );
}
