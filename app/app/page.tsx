"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  AlertTriangle, ArrowRight, BarChart3, BookOpen, Camera, ChevronRight, ClipboardList, FileText, Handshake, IndianRupee, Package, PackageX, Plus, Users, Wallet,
} from "lucide-react";
import { Avatar, Card, Pill, Stat, cls } from "@/components/ui";
import { billTotals, money, money0 } from "@/lib/gst";
import { ageing, daysBetween, ledgers } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { EstimatePanel } from "@/components/EstimatePanel";
import { tx } from "@/lib/tx";

type Todo = { key: string; href: string; icon: React.ReactNode; tone: "bad" | "warn" | "teal" | "violet"; title: string; sub: string; amount?: number };

export default function Home() {
  const { state } = useStore();
  const today = todayISO();

  const d = useMemo(() => {
    const final = state.bills.filter((b) => b.status === "final");
    const inv = final.filter((b) => b.type === "invoice").map((b) => ({ b, t: billTotals(b, state.business, state.parties) }));
    const todayInv = inv.filter((x) => x.b.date === today);
    const collectedToday = state.payments.filter((p) => p.date === today).reduce((a, p) => a + p.amount, 0);
    const led = [...ledgers(state, today).values()];
    const owing = led.filter((l) => l.balance > 0.5);
    const age = ageing(owing);
    const overdue = owing.filter((l) => l.overdue > 0).sort((a, b) => b.overdue - a.overdue);
    const openEst = final.filter((b) => b.type === "estimate" && !b.convertedTo && b.estStatus !== "lost");
    const openEstV = openEst.reduce((a, b) => a + billTotals(b, state.business, state.parties).total, 0);

    const todos: Todo[] = [];
    const review = state.docs.filter((x) => x.status === "review");
    if (review.length) todos.push({ key: "rev", href: "/app/documents?status=review", icon: <FileText size={18} />, tone: "violet", title: tx(review.length === 1 ? "{n} parchi to check" : "{n} parchis to check", { n: review.length }), sub: tx("Check the lines and make the bill") });
    for (const l of owing.filter((x) => x.party.promise)) {
      const p = l.party.promise!;
      const late = daysBetween(p.date, today);
      if (late >= 0) todos.push({ key: "pr" + l.party.id, href: `/app/parties/${l.party.id}`, icon: <Handshake size={18} />, tone: late > 0 ? "bad" : "warn", title: tx(late > 0 ? "{name} missed a payment promise" : "{name} promised to pay today", { name: l.party.name }), sub: `${money0(p.amount)} · ${p.note ?? ""}`, amount: p.amount });
    }
    for (const l of overdue.slice(0, 3)) {
      todos.push({ key: "od" + l.party.id, href: `/app/parties/${l.party.id}`, icon: <AlertTriangle size={18} />, tone: "bad", title: tx("{name} is overdue", { name: l.party.name }), sub: `${money0(l.overdue)} ${tx("past due")} · ${l.oldestDays} ${tx("days old")}`, amount: l.overdue });
    }
    for (const l of owing.filter((x) => x.party.dispute)) {
      todos.push({ key: "ds" + l.party.id, href: `/app/parties/${l.party.id}`, icon: <AlertTriangle size={18} />, tone: "warn", title: `${l.party.name} ${tx("disputes the amount")}`, sub: l.party.dispute! });
    }
    const waiting = openEst.filter((b) => b.estStatus === "sent" && b.sentAt && daysBetween(b.sentAt.slice(0, 10), today) >= 3);
    if (waiting.length) todos.push({ key: "est", href: "/app/estimates?filter=open", icon: <ClipboardList size={18} />, tone: "teal", title: tx(waiting.length === 1 ? "{n} estimate sent, no answer yet" : "{n} estimates sent, no answer yet", { n: waiting.length }), sub: tx("Follow up with the customer") });
    const low = state.items.filter((i) => i.stock !== undefined && i.stock <= (i.lowStock ?? 0));
    if (low.length) todos.push({ key: "stk", href: "/app/stock?filter=low", icon: <PackageX size={18} />, tone: "warn", title: tx(low.length === 1 ? "{n} item running low" : "{n} items running low", { n: low.length }), sub: low.slice(0, 3).map((i) => i.name).join(", ") });

    const days = Array.from({ length: 14 }, (_, i) => {
      const dt = new Date(); dt.setDate(dt.getDate() - (13 - i));
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      return { key, label: dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), v: inv.filter((x) => x.b.date === key).reduce((a, x) => a + x.t.total, 0) };
    });

    return {
      salesToday: todayInv.reduce((a, x) => a + x.t.total, 0), billsToday: todayInv.length, collectedToday,
      age, overdueCount: overdue.length, owingCount: owing.length, openEst: openEst.length, openEstV, todos, days,
    };
  }, [state, today]);

  const hour = new Date().getHours();
  const hello = tx(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
  const max = Math.max(...d.days.map((x) => x.v), 1);
  const weekTotal = d.days.slice(7).reduce((a, x) => a + x.v, 0);
  const recent = state.bills.slice(0, 5);
  const toneCls = { bad: "bg-bad-50 text-bad", warn: "bg-warn-50 text-warn", teal: "bg-teal-50 text-teal-dark", violet: "bg-violet-50 text-violet" };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <p className="text-mute text-[15px]">{new Date().toLocaleDateString(tx("en-IN"), { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight leading-tight">{hello}, {state.members[0]?.name.split(" ")[0]}</h1>
      </div>

      {/* main action */}
      <div className="rounded-3xl bg-navy text-white p-5 sm:p-7 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-teal/30 blur-2xl" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5 justify-between">
          <div className="max-w-md">
            <p className="text-[22px] sm:text-[26px] font-bold leading-tight">{tx("Photo of the parchi, pakka bill in a minute")}</p>
            <p className="text-white/70 mt-1.5 text-[15px]">{tx("Handwritten or printed, Hindi or English. We read it and match your items.")}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
            <Link href="/app/capture" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-teal hover:bg-teal-dark font-semibold"><Camera size={19} />{tx("Scan parchi")}</Link>
            <Link href="/app/bills/new" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-white/10 hover:bg-white/15 font-semibold"><Plus size={19} />{tx("New bill")}</Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label={tx("Sales today")} value={money0(d.salesToday)} sub={tx(d.billsToday === 1 ? "{n} bill" : "{n} bills", { n: d.billsToday })} tone="teal" icon={<IndianRupee size={16} />} href="/app/bills" />
        <Stat label={tx("Collected today")} value={money0(d.collectedToday)} sub={tx("Cash, UPI and bank")} tone="ok" icon={<Wallet size={16} />} href="/app/udhaar?tab=payments" />
        <Stat label={tx("Udhaar to collect")} value={money0(d.age.total)} sub={<span className={d.overdueCount ? "text-bad font-semibold" : ""}>{d.overdueCount} {tx("overdue")} · {d.owingCount} {tx("customers")}</span>} tone="bad" icon={<BookOpen size={16} />} href="/app/udhaar" />
        <Stat label={tx("Open estimates")} value={money0(d.openEstV)} sub={`${d.openEst} ${tx("not yet pakka")}`} tone="violet" icon={<ClipboardList size={16} />} href="/app/estimates" />
      </div>

      {state.bills.length === 0 && (
        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("First steps for your shop")}</p>
          <ol className="mt-3 grid sm:grid-cols-2 gap-2.5">
            {([
              ["/app/capture", tx("Scan your first parchi"), tx("Take a photo, we read it"), state.docs.length > 0],
              ["/app/items", tx("Check your item rates"), tx("Rates, GST and stock"), state.items.some((i) => i.stock !== undefined)],
              ["/app/parties", tx("Add your regular customers"), tx("For udhaar and reminders"), state.parties.length > 1],
              ["/app/settings", tx("Add UPI ID and logo"), tx("Bills get a pay QR"), !!state.business.upiId],
            ] as const).map(([href, title, sub, done], i) => (
              <li key={href}>
                <Link href={href} className={cls("flex items-center gap-3 rounded-xl border p-3.5 hover:bg-soft", done ? "border-ok/30 bg-ok-50/50" : "border-line")}>
                  <span className={cls("size-8 rounded-full grid place-items-center text-sm font-bold", done ? "bg-ok text-white" : "bg-soft text-mute")}>{done ? "✓" : i + 1}</span>
                  <span className="min-w-0"><span className="block font-semibold truncate">{title}</span><span className="block text-xs text-mute">{sub}</span></span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-5 sm:gap-6">
        <Card>
          <div className="px-5 pt-5 pb-2 flex items-center justify-between">
            <p className="font-bold text-[17px]">{tx("Needs your attention")}</p>
            {d.todos.length > 0 && <Pill tone="bad">{d.todos.length}</Pill>}
          </div>
          {d.todos.length ? (
            <ul className="px-2 pb-2">
              {d.todos.slice(0, 7).map((x) => (
                <li key={x.key}>
                  <Link href={x.href} className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-soft">
                    <span className={cls("size-10 rounded-xl grid place-items-center shrink-0", toneCls[x.tone])}>{x.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[15px] leading-snug">{x.title}</p>
                      <p className="text-[13px] text-mute truncate">{x.sub}</p>
                    </div>
                    <ChevronRight size={18} className="text-mute shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-mute text-center py-10">{tx("All clear. Nothing waiting.")}</p>}
        </Card>

        <Card className="p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-bold text-[17px]">{tx("Sales, last 14 days")}</p>
            <p className="text-sm text-mute">{tx("This week")} <b className="text-ink tnum">{money0(weekTotal)}</b></p>
          </div>
          <div className="mt-6 h-44 flex items-end gap-1.5">
            {d.days.map((x) => (
              <div key={x.key} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                <span className="absolute -top-6 text-[10px] text-mute tnum opacity-0 group-hover:opacity-100 whitespace-nowrap">{x.v ? money0(x.v) : ""}</span>
                <div className={cls("w-full rounded-md transition-colors", x.key === today ? "bg-teal" : "bg-teal-100 group-hover:bg-teal/60")} style={{ height: `${(x.v / max) * 100}%`, minHeight: x.v ? 6 : 2 }} title={`${x.label}: ${money(x.v)}`} />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-xs text-mute mt-2"><span>{d.days[0].label}</span><span>{tx("Today")}</span></div>
          <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-line text-center">
            <div><p className="text-xs text-mute">0–30 {tx("days")}</p><p className="font-bold tnum">{money0(d.age.b0_30)}</p></div>
            <div><p className="text-xs text-mute">31–60 {tx("days")}</p><p className="font-bold tnum text-warn">{money0(d.age.b31_60)}</p></div>
            <div><p className="text-xs text-mute">60+ {tx("days")}</p><p className="font-bold tnum text-bad">{money0(d.age.b60)}</p></div>
          </div>
          <p className="text-xs text-mute text-center mt-1">{tx("Udhaar by age")}</p>
        </Card>
      </div>

      <Card>
        <div className="px-5 pt-5 pb-1 flex justify-between items-center">
          <p className="font-bold text-[17px]">{tx("Recent bills")}</p>
          <Link href="/app/bills" className="text-sm text-teal-dark font-semibold inline-flex items-center gap-1">{tx("All bills")}<ArrowRight size={14} /></Link>
        </div>
        <ul className="px-2 pb-2">
          {recent.map((b) => {
            const party = state.parties.find((p) => p.id === b.partyId);
            const tt = billTotals(b, state.business, state.parties);
            return (
              <li key={b.id}>
                <Link href={`/app/bills/${b.id}`} className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-soft">
                  <Avatar name={party?.name ?? "?"} tone={b.type === "invoice" ? "teal" : "violet"} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{party?.name}</p>
                    <p className="text-[13px] text-mute">{b.number} · {b.type === "invoice" ? (tx("Tax invoice")) : (tx("Estimate"))}{b.status === "cancelled" ? ` · ${tx("Cancelled")}` : ""}</p>
                  </div>
                  <p className="font-bold tnum whitespace-nowrap">{money0(tt.total)}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>

      <EstimatePanel />

      <div className="grid grid-cols-3 gap-3 lg:hidden">
        {[
          { href: "/app/parties", label: tx("Customers"), icon: <Users size={20} /> },
          { href: "/app/items", label: tx("Items"), icon: <Package size={20} /> },
          { href: "/app/reports", label: tx("Reports"), icon: <BarChart3 size={20} /> },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="rounded-2xl bg-white border border-line shadow-card p-4 text-center font-semibold text-sm">
            <span className="mx-auto mb-1.5 size-10 rounded-xl bg-soft grid place-items-center text-ink">{x.icon}</span>{tx(x.label)}
          </Link>
        ))}
      </div>
    </div>
  );
}
