"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Handshake, MapPin, MessageSquareWarning, Pencil, Phone, Printer, Receipt, Users, Wallet } from "lucide-react";
import { Avatar, Button, Card, Empty, Field, LinkButton, Modal, Pill, Stat, Toast, cls } from "@/components/ui";
import { MODES, PaymentModal, RemindButton } from "@/components/Money";
import { billTotals, money, money0 } from "@/lib/gst";
import { addDays, ledgers } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { KIND_LABEL } from "@/lib/labels";
import { tx } from "@/lib/tx";

export default function PartyPage() {
  const { id } = useParams<{ id: string }>();
  const { state, patchParty } = useStore();
  const today = todayISO();
  const party = state.parties.find((p) => p.id === id);
  const [pay, setPay] = useState(false);
  const [promise, setPromise] = useState(false);
  const [dispute, setDispute] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tab, setTab] = useState<"statement" | "bills">("statement");

  const led = useMemo(() => (party ? ledgers(state, today).get(party.id) : undefined), [state, today, party]);

  const statement = useMemo(() => {
    if (!party) return [];
    const bills = state.bills.filter((b) => b.partyId === party.id && b.type === "invoice" && b.status === "final")
      .map((b) => ({ date: b.date, kind: "bill" as const, id: b.id, label: b.number, debit: billTotals(b, state.business, state.parties).total, credit: 0 }));
    const pays = state.payments.filter((p) => p.partyId === party.id)
      .map((p) => ({ date: p.date, kind: "pay" as const, id: p.id, label: `${tx("{mode} payment", { mode: tx(MODES.find((m) => m.v === p.mode)?.label ?? "") })}${p.note ? ` · ${tx(p.note)}` : ""}`, debit: 0, credit: p.amount }));
    let run = 0;
    return [...bills, ...pays].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "bill" ? -1 : 1))
      .map((r) => ({ ...r, balance: (run += r.debit - r.credit) })).reverse();
  }, [state, party]);

  if (!party) return <Card><Empty icon={<Users />} title={tx("Customer not found")} action={<LinkButton href="/app/parties" variant="secondary">{tx("All customers")}</LinkButton>} /></Card>;

  const bills = state.bills.filter((b) => b.partyId === party.id);
  const balance = led?.balance ?? 0;

  return (
    <div>
      <Link href="/app/parties" className="no-print inline-flex items-center gap-1.5 text-sm font-semibold text-mute hover:text-ink mb-4"><ArrowLeft size={16} />{tx("Customers")}</Link>

      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={party.name} size={56} tone={led && led.overdue > 0 ? "bad" : "teal"} />
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight leading-tight">{party.name}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-mute">
            <Pill tone="teal">{tx(KIND_LABEL[party.kind ?? "retail"])}</Pill>
            {party.city && <span className="inline-flex items-center gap-1"><MapPin size={14} />{party.city}</span>}
            {party.phone && <span>{party.phone}</span>}
            <span>{party.gstin ? `GSTIN ${party.gstin}` : "No GSTIN"}</span>
          </div>
        </div>
        <Link href={`/app/parties?edit=${party.id}`} className="no-print size-10 grid place-items-center rounded-xl border border-line hover:bg-soft" aria-label={tx("Edit customer")}><Pencil size={17} /></Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-5">
        <Stat label={tx("Balance due")} value={money0(Math.max(balance, 0))} sub={balance < -0.5 ? `Advance ${money0(-balance)}` : led?.overdue ? <span className="text-bad font-semibold">{money0(led.overdue)} overdue</span> : "Nothing overdue"} tone="bad" icon={<Wallet size={16} />} />
        <Stat label={tx("Total business")} value={money0(led?.billed ?? 0)} sub={tx("{n} invoices", { n: bills.filter((b) => b.type === "invoice").length })} tone="teal" icon={<Receipt size={16} />} />
        <Stat label={tx("Total paid")} value={money0(led?.paid ?? 0)} sub={led?.lastPayment ? `${tx("Last on")} ${led.lastPayment.split("-").reverse().join("/")}` : tx("No payment yet")} tone="ok" icon={<Wallet size={16} />} />
        <Stat label={tx("Credit period")} value={`${party.creditDays ?? 15} ${tx("days")}`} sub={led?.open.length ? tx("Oldest bill {n} days", { n: led.oldestDays }) : tx("No open bills")} tone="navy" icon={<Handshake size={16} />} />
      </div>

      {(party.promise || party.dispute) && (
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          {party.promise && (
            <div className="rounded-2xl border border-warn/30 bg-warn-50 p-4 flex gap-3">
              <Handshake className="text-warn shrink-0" size={20} />
              <div className="flex-1"><p className="font-semibold">Promised {money0(party.promise.amount)} by {party.promise.date.split("-").reverse().join("/")}</p>{party.promise.note && <p className="text-sm text-mute">{party.promise.note}</p>}</div>
              <button className="text-sm font-semibold text-warn no-print" onClick={() => patchParty(party.id, { promise: undefined })}>{tx("Clear")}</button>
            </div>
          )}
          {party.dispute && (
            <div className="rounded-2xl border border-bad/20 bg-bad-50 p-4 flex gap-3">
              <MessageSquareWarning className="text-bad shrink-0" size={20} />
              <div className="flex-1"><p className="font-semibold">{tx("Disputes the amount")}</p><p className="text-sm text-mute">{party.dispute}</p></div>
              <button className="text-sm font-semibold text-bad no-print" onClick={() => { patchParty(party.id, { dispute: undefined }); setToast("Dispute marked resolved"); }}>{tx("Resolve")}</button>
            </div>
          )}
        </div>
      )}

      <div className="no-print flex flex-wrap gap-2 mt-5">
        <Button onClick={() => setPay(true)}><Wallet size={17} />{tx("Record payment")}</Button>
        {led && balance > 0.5 && <RemindButton ledger={led} />}
        {party.phone && <a href={`tel:${party.phone.replace(/\D/g, "")}`} className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-line bg-white font-semibold hover:bg-soft"><Phone size={17} />{tx("Call")}</a>}
        <LinkButton href={`/app/bills/new?party=${party.id}`} variant="secondary"><Receipt size={17} />{tx("New bill")}</LinkButton>
        <Button variant="secondary" onClick={() => setPromise(true)}><Handshake size={17} />{tx("Payment promise")}</Button>
        <Button variant="secondary" onClick={() => setDispute(true)}><MessageSquareWarning size={17} />{tx("Note a dispute")}</Button>
        <Button variant="ghost" onClick={() => { setTab("statement"); setTimeout(() => window.print(), 50); }}><Printer size={17} />{tx("Print statement")}</Button>
      </div>

      <div className="no-print mt-6 flex rounded-xl bg-white border border-line p-1 font-semibold text-sm w-fit">
        <button onClick={() => setTab("statement")} className={cls("px-4 h-9 rounded-lg", tab === "statement" ? "bg-navy text-white" : "text-mute")}>{tx("Statement")}</button>
        <button onClick={() => setTab("bills")} className={cls("px-4 h-9 rounded-lg", tab === "bills" ? "bg-navy text-white" : "text-mute")}>{tx("All bills and estimates")}</button>
      </div>

      {tab === "statement" ? (
        <Card className="mt-3 print-area overflow-hidden">
          <div className="hidden print:block p-5 border-b border-line">
            <p className="text-lg font-bold">{state.business.name}</p>
            <p className="text-sm">{tx("Statement of account:")} {party.name} · {tx("as on")} {today.split("-").reverse().join("/")}</p>
          </div>
          {statement.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm tnum">
                <thead><tr className="bg-soft text-mute text-xs text-left"><th className="p-3 font-semibold">{tx("Date")}</th><th className="p-3 font-semibold">{tx("Details")}</th><th className="p-3 font-semibold text-right">{tx("Bill")}</th><th className="p-3 font-semibold text-right">{tx("Paid")}</th><th className="p-3 font-semibold text-right">{tx("Balance")}</th></tr></thead>
                <tbody>
                  {statement.map((r) => (
                    <tr key={r.kind + r.id} className="border-t border-line">
                      <td className="p-3 whitespace-nowrap">{r.date.split("-").reverse().join("/")}</td>
                      <td className="p-3">{r.kind === "bill" ? <Link href={`/app/bills/${r.id}`} className="font-semibold hover:underline">{r.label}</Link> : <span className="text-ok font-medium">{r.label}</span>}</td>
                      <td className="p-3 text-right whitespace-nowrap">{r.debit ? money(r.debit) : ""}</td>
                      <td className="p-3 text-right whitespace-nowrap text-ok">{r.credit ? money(r.credit) : ""}</td>
                      <td className={cls("p-3 text-right whitespace-nowrap font-semibold", r.balance > 0.5 && "text-bad")}>{money(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty icon={<Receipt />} title={tx("No bills yet")} />}
        </Card>
      ) : (
        <Card className="mt-3">
          {bills.length ? (
            <ul className="divide-y divide-line">
              {bills.map((b) => {
                const open = led?.open.find((o) => o.bill.id === b.id);
                return (
                  <li key={b.id}>
                    <Link href={`/app/bills/${b.id}`} className="p-4 flex items-center gap-3 hover:bg-soft">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold">{b.number}</p>
                        <p className="text-[13px] text-mute">{b.date.split("-").reverse().join("/")} · {tx(b.type === "invoice" ? "Tax invoice" : "Estimate")}</p>
                      </div>
                      {b.status === "cancelled" ? <Pill tone="gray">{tx("Cancelled")}</Pill> : b.type === "invoice" ? (open ? <Pill tone={open.overdueDays ? "bad" : "warn"}>{money0(open.due)} due</Pill> : <Pill tone="ok">{tx("Paid")}</Pill>) : <Pill tone="violet">{b.convertedTo ? "Won" : b.estStatus ?? "draft"}</Pill>}
                      <p className="font-bold tnum whitespace-nowrap w-24 text-right">{money0(billTotals(b, state.business, state.parties).total)}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <Empty icon={<Receipt />} title={tx("No bills yet")} />}
        </Card>
      )}

      {pay && <PaymentModal open onClose={() => setPay(false)} party={party} suggested={Math.max(balance, 0) || undefined} onSaved={(n) => setToast(`${money0(n)} saved`)} />}
      <PromiseModal open={promise} onClose={() => setPromise(false)} suggested={Math.max(balance, 0)} onSave={(p) => { patchParty(party.id, { promise: p }); setPromise(false); setToast("Promise saved. It shows on Home on the day."); }} />
      <Modal open={dispute} onClose={() => setDispute(false)} title={tx("What does the customer say?")}>
        <form onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("d") ?? "").trim(); if (v) { patchParty(party.id, { dispute: v }); setToast("Dispute noted"); } setDispute(false); }} className="space-y-4">
          <textarea name="d" id="dispute-text" className="field min-h-24" defaultValue={party.dispute} placeholder="e.g. Says 2 boxes were returned" autoFocus />
          <Button className="w-full">{tx("Save")}</Button>
        </form>
      </Modal>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function PromiseModal({ open, onClose, suggested, onSave }: { open: boolean; onClose(): void; suggested: number; onSave(p: { amount: number; date: string; note?: string }): void }) {
  const [amount, setAmount] = useState(String(Math.round(suggested)));
  const [date, setDate] = useState(addDays(todayISO(), 3));
  const [note, setNote] = useState("");
  return (
    <Modal open={open} onClose={onClose} title={tx("Customer promised to pay")}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (Number(amount) > 0) onSave({ amount: Number(amount), date, note: note.trim() || undefined }); }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label={tx("Amount (₹)")}><input id="pr-amount" className="field tnum" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} /></Field>
          <Field label={tx("By date")}><input id="pr-date" type="date" className="field" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label={tx("Note (optional)")}><input id="pr-note" className="field" value={note} placeholder="e.g. After the site payment comes" onChange={(e) => setNote(e.target.value)} /></Field>
        <Button className="w-full">{tx("Save promise")}</Button>
      </form>
    </Modal>
  );
}
