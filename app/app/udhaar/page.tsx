"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { BookOpen, Handshake, IndianRupee, Phone, Plus, Search, Trash2, Wallet } from "lucide-react";
import { Avatar, Button, Card, Chips, Empty, PageHeader, Pill, Stat, Toast, cls } from "@/components/ui";
import { MODES, PaymentModal, RemindButton } from "@/components/Money";
import { money0 } from "@/lib/gst";
import { ageing, daysBetween, ledgers, type PartyLedger } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { can } from "@/lib/roles";
import { useStore } from "@/lib/store";

type Filter = "all" | "overdue" | "soon" | "promised" | "disputed";

export default function UdhaarPage() {
  return <Suspense><Udhaar /></Suspense>;
}

function Udhaar() {
  const { state, deletePayment, cloud } = useStore();
  const hi = state.lang === "hi";
  const today = todayISO();
  const [tab, setTab] = useState<"owe" | "payments">(useSearchParams().get("tab") === "payments" ? "payments" : "owe");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [pay, setPay] = useState<PartyLedger | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const all = useMemo(() => [...ledgers(state, today).values()].filter((l) => l.balance > 0.5).sort((a, b) => b.overdue - a.overdue || b.balance - a.balance), [state, today]);
  const age = ageing(all);
  const month = today.slice(0, 7);
  const collectedMonth = state.payments.filter((p) => p.date.startsWith(month)).reduce((a, p) => a + p.amount, 0);
  const promised = all.filter((l) => l.party.promise && daysBetween(today, l.party.promise.date) <= 7);
  const remindedIds = new Set(state.reminders.filter((r) => r.at.slice(0, 7) === month).map((r) => r.partyId));
  const recovered = state.payments.filter((p) => p.date.startsWith(month) && remindedIds.has(p.partyId)).reduce((a, p) => a + p.amount, 0);

  const counts: Record<Filter, number> = {
    all: all.length,
    overdue: all.filter((l) => l.overdue > 0).length,
    soon: all.filter((l) => l.overdue === 0 && l.open.some((o) => daysBetween(today, o.dueDate) <= 7)).length,
    promised: all.filter((l) => l.party.promise).length,
    disputed: all.filter((l) => l.party.dispute).length,
  };
  const rows = all.filter((l) => {
    if (filter === "overdue" && !(l.overdue > 0)) return false;
    if (filter === "soon" && !(l.overdue === 0 && l.open.some((o) => daysBetween(today, o.dueDate) <= 7))) return false;
    if (filter === "promised" && !l.party.promise) return false;
    if (filter === "disputed" && !l.party.dispute) return false;
    const s = q.trim().toLowerCase();
    return !s || l.party.name.toLowerCase().includes(s) || (l.party.phone ?? "").includes(s);
  });

  const payments = state.payments.slice().sort((a, b) => b.date.localeCompare(a.date)).filter((p) => {
    const s = q.trim().toLowerCase();
    return !s || (state.parties.find((x) => x.id === p.partyId)?.name ?? "").toLowerCase().includes(s);
  });

  const bar = (v: number) => `${age.total ? (v / age.total) * 100 : 0}%`;

  return (
    <div>
      <PageHeader title={hi ? "उधार खाता" : "Udhaar khata"} sub={hi ? "किसका कितना बाकी है, कब से, और वसूली" : "Who owes you, since when, and what came back."}
        actions={<Button onClick={() => setPay(all[0] ?? null)} variant="secondary" className="hidden sm:inline-flex"><Plus size={16} />{hi ? "पैसा आया" : "Record payment"}</Button>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label={hi ? "कुल बकाया" : "Total udhaar"} value={money0(age.total)} sub={`${all.length} ${hi ? "ग्राहक" : "customers"}`} tone="bad" icon={<BookOpen size={16} />} />
        <Stat label={hi ? "इस महीने आया" : "Collected this month"} value={money0(collectedMonth)} tone="ok" icon={<Wallet size={16} />} />
        <Stat label={hi ? "इस हफ़्ते वादा" : "Promised this week"} value={money0(promised.reduce((a, l) => a + (l.party.promise?.amount ?? 0), 0))} sub={`${promised.length} ${hi ? "ग्राहक" : "customers"}`} tone="warn" icon={<Handshake size={16} />} />
        <Stat label={hi ? "याद दिलाने के बाद आया" : "Recovered after reminders"} value={money0(recovered)} sub={hi ? "इस महीने" : "This month"} tone="teal" icon={<IndianRupee size={16} />} />
      </div>

      <Card className="p-5 mt-4">
        <div className="flex justify-between text-sm font-semibold mb-2"><span>{hi ? "उधार कितना पुराना है" : "How old is the udhaar"}</span><span className="tnum">{money0(age.total)}</span></div>
        <div className="h-3 rounded-full bg-soft overflow-hidden flex">
          <div className="bg-teal" style={{ width: bar(age.b0_30) }} />
          <div className="bg-warn" style={{ width: bar(age.b31_60) }} />
          <div className="bg-bad" style={{ width: bar(age.b60) }} />
        </div>
        <div className="grid grid-cols-3 gap-2 mt-3 text-sm">
          <p><span className="inline-block size-2.5 rounded-full bg-teal mr-1.5" />0–30 {hi ? "दिन" : "days"}<br /><b className="tnum">{money0(age.b0_30)}</b></p>
          <p><span className="inline-block size-2.5 rounded-full bg-warn mr-1.5" />31–60 {hi ? "दिन" : "days"}<br /><b className="tnum">{money0(age.b31_60)}</b></p>
          <p><span className="inline-block size-2.5 rounded-full bg-bad mr-1.5" />60+ {hi ? "दिन" : "days"}<br /><b className="tnum">{money0(age.b60)}</b></p>
        </div>
      </Card>

      <div className="mt-6 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex rounded-xl bg-white border border-line p-1 font-semibold text-sm">
          <button onClick={() => setTab("owe")} className={cls("px-4 h-9 rounded-lg", tab === "owe" ? "bg-navy text-white" : "text-mute")}>{hi ? "किसका बाकी" : "Who owes"}</button>
          <button onClick={() => setTab("payments")} className={cls("px-4 h-9 rounded-lg", tab === "payments" ? "bg-navy text-white" : "text-mute")}>{hi ? "आए पैसे" : "Payments received"}</button>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input id="udhaar-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hi ? "नाम या फ़ोन खोजें" : "Search name or phone"} className="field pl-9 bg-white" />
        </div>
      </div>

      {tab === "owe" ? (
        <>
          <div className="mt-3">
            <Chips<Filter> value={filter} onChange={setFilter} options={[
              { v: "all", label: `${hi ? "सभी" : "All"} ${counts.all}` },
              { v: "overdue", label: `${hi ? "तारीख निकली" : "Overdue"} ${counts.overdue}` },
              { v: "soon", label: `${hi ? "जल्द देय" : "Due this week"} ${counts.soon}` },
              { v: "promised", label: `${hi ? "वादा किया" : "Promised"} ${counts.promised}` },
              { v: "disputed", label: `${hi ? "आपत्ति" : "Disputed"} ${counts.disputed}` },
            ]} />
          </div>
          <Card className="mt-3">
            {rows.length ? (
              <ul className="divide-y divide-line">
                {rows.map((l) => {
                  const late = l.overdue > 0;
                  return (
                    <li key={l.party.id} className="p-4 flex flex-wrap items-center gap-3">
                      <Link href={`/app/parties/${l.party.id}`} className="flex items-center gap-3 flex-1 min-w-[220px]">
                        <Avatar name={l.party.name} tone={late ? "bad" : "teal"} size={44} />
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{l.party.name}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[13px] text-mute">
                            {late ? <Pill tone="bad">{hi ? "तारीख निकली" : "Overdue"} · {l.oldestDays}d</Pill> : <Pill tone="gray">{l.oldestDays} {hi ? "दिन" : "days"}</Pill>}
                            {l.party.promise && <Pill tone="warn">{hi ? "वादा" : "Promised"} {money0(l.party.promise.amount)} · {l.party.promise.date.split("-").reverse().slice(0, 2).join("/")}</Pill>}
                            {l.party.dispute && <Pill tone="warn">{hi ? "आपत्ति" : "Disputed"}</Pill>}
                            <span>{l.open.length} {hi ? "बिल" : l.open.length === 1 ? "bill" : "bills"}{l.lastReminder ? ` · ${hi ? "याद दिलाया" : "reminded"} ${daysBetween(l.lastReminder.slice(0, 10), today)}d ${hi ? "पहले" : "ago"}` : ""}</span>
                          </div>
                        </div>
                      </Link>
                      <div className="text-right tnum ml-auto">
                        <p className={cls("text-[18px] font-bold whitespace-nowrap", late && "text-bad")}>{money0(l.balance)}</p>
                        {late && <p className="text-xs text-bad">{money0(l.overdue)} {hi ? "देय" : "past due"}</p>}
                      </div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        {l.party.phone && <a href={`tel:${l.party.phone.replace(/\D/g, "")}`} className="size-10 grid place-items-center rounded-xl border border-line hover:bg-soft shrink-0" aria-label={`Call ${l.party.name}`}><Phone size={17} /></a>}
                        <RemindButton ledger={l} compact className="flex-1 sm:flex-none" />
                        <Button variant="secondary" className="min-h-10 h-10 text-sm flex-1 sm:flex-none" onClick={() => setPay(l)}><Wallet size={16} />{hi ? "पैसा आया" : "Got paid"}</Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <Empty icon={<BookOpen />} title={hi ? "कोई उधार नहीं" : "No udhaar here"} sub={hi ? "बढ़िया!" : "Nobody in this list owes you money."} />}
          </Card>
        </>
      ) : (
        <Card className="mt-3">
          {payments.length ? (
            <ul className="divide-y divide-line">
              {payments.slice(0, 80).map((p) => {
                const party = state.parties.find((x) => x.id === p.partyId);
                const bill = p.billId ? state.bills.find((b) => b.id === p.billId) : undefined;
                const M = MODES.find((m) => m.v === p.mode)!;
                return (
                  <li key={p.id} className="p-4 flex items-center gap-3">
                    <span className="size-10 rounded-xl bg-ok-50 text-ok grid place-items-center shrink-0"><M.icon size={18} /></span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{party?.name}</p>
                      <p className="text-[13px] text-mute">{p.date.split("-").reverse().join("/")} · {M.label}{bill ? ` · ${bill.number}` : ""}{p.note ? ` · ${p.note}` : ""}</p>
                    </div>
                    <p className="font-bold tnum text-ok whitespace-nowrap">+{money0(p.amount)}</p>
                    {can(cloud.role, "deletePayments") && <button onClick={() => { if (window.confirm(`Delete this ${money0(p.amount)} payment from ${party?.name}? The udhaar goes back up.`)) { deletePayment(p.id); setToast("Payment deleted"); } }}
                      className="size-9 grid place-items-center rounded-lg text-mute hover:text-bad hover:bg-bad-50" aria-label="Delete payment"><Trash2 size={16} /></button>}
                  </li>
                );
              })}
            </ul>
          ) : <Empty icon={<Wallet />} title="No payments yet" />}
        </Card>
      )}

      {pay && <PaymentModal key={pay.party.id} open onClose={() => setPay(null)} party={pay.party} suggested={pay.balance} onSaved={(n) => setToast(`${money0(n)} saved for ${pay.party.name}`)} />}
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
