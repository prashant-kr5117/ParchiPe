"use client";

import { useState } from "react";
import { Banknote, Building2, CreditCard, MessageCircle, Smartphone } from "lucide-react";
import { Button, Field, Modal, cls } from "./ui";
import { money0 } from "@/lib/gst";
import { upiLink, waLink, type PartyLedger } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { Business, Party, PayMode } from "@/lib/types";

export const MODES: { v: PayMode; label: string; icon: typeof Banknote }[] = [
  { v: "cash", label: "Cash", icon: Banknote },
  { v: "upi", label: "UPI", icon: Smartphone },
  { v: "bank", label: "Bank", icon: Building2 },
  { v: "cheque", label: "Cheque", icon: CreditCard },
];

export function ModePicker({ value, onChange }: { value: PayMode; onChange(v: PayMode): void }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {MODES.map((m) => (
        <button key={m.v} type="button" onClick={() => onChange(m.v)}
          className={cls("h-16 rounded-xl border-2 flex flex-col items-center justify-center gap-1 text-sm font-semibold", value === m.v ? "border-teal bg-teal-50 text-teal-dark" : "border-line hover:bg-soft")}>
          <m.icon size={18} />{m.label}
        </button>
      ))}
    </div>
  );
}

/** Record money received from a customer, optionally against one bill. */
export function PaymentModal({ open, onClose, party, billId, suggested, onSaved }: {
  open: boolean; onClose(): void; party?: Party; billId?: string; suggested?: number; onSaved?(amount: number): void;
}) {
  const { addPayment } = useStore();
  const [amount, setAmount] = useState(suggested ? String(Math.round(suggested)) : "");
  const [mode, setMode] = useState<PayMode>("cash");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  if (!party) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Payment from ${party.name}`}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const n = Number(amount);
        if (!(n > 0)) return setErr("Enter the amount received.");
        addPayment({ partyId: party.id, billId, amount: n, date, mode, note: note.trim() || undefined });
        onSaved?.(n);
        onClose();
      }}>
        <Field label="Amount received (₹)">
          <input id="pay-amount" className="field text-[22px] font-bold tnum h-14" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} autoFocus />
        </Field>
        {suggested ? (
          <div className="flex gap-2 flex-wrap">
            {[suggested, suggested / 2].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => (
              <button key={v} type="button" className="chip" onClick={() => setAmount(String(Math.round(v)))}>{v === suggested ? "Full" : "Half"} · {money0(v)}</button>
            ))}
          </div>
        ) : null}
        <Field label="How was it paid?"><ModePicker value={mode} onChange={setMode} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><input id="pay-date" type="date" className="field" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Note (optional)"><input id="pay-note" className="field" value={note} placeholder="UPI ref, cheque no." onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        {err && <p className="text-bad text-sm" role="alert">{err}</p>}
        <Button className="w-full h-12">Save payment</Button>
      </form>
    </Modal>
  );
}

export function reminderText(b: Business, l: PartyLedger, lang: "en" | "hi") {
  const lines = l.open.slice(0, 6).map((o) => `• ${o.bill.number} (${o.bill.date.split("-").reverse().join("/")}): ${money0(o.due)}`).join("\n");
  const pay = b.upiId ? upiLink(b.upiId, b.name, l.balance, `Payment to ${b.name}`) : "";
  if (lang === "hi") {
    return `नमस्ते ${l.party.name} जी,\n${b.name} में आपका ${money0(l.balance)} बकाया है:\n${lines}\n\nUPI से भुगतान करें: ${b.upiId}${pay ? `\n${pay}` : ""}\n\nधन्यवाद 🙏`;
  }
  return `Namaste ${l.party.name} ji,\nA friendly reminder from ${b.name}. Your balance is ${money0(l.balance)}:\n${lines}\n\nPay by UPI: ${b.upiId}${pay ? `\n${pay}` : ""}\n\nThank you 🙏`;
}

/** Opens WhatsApp with the reminder filled in and writes it to the reminder log. */
export function RemindButton({ ledger, compact, className }: { ledger: PartyLedger; compact?: boolean; className?: string }) {
  const { state, logReminder } = useStore();
  return (
    <a href={waLink(ledger.party.phone, reminderText(state.business, ledger, state.lang))} target="_blank" rel="noopener"
      onClick={() => logReminder({ partyId: ledger.party.id, channel: "whatsapp", amount: ledger.balance, note: "WhatsApp reminder with UPI link" })}
      className={cls("inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-white bg-[#1aa457] hover:bg-[#168f4b] transition-colors", compact ? "h-10 px-3 text-sm" : "h-11 px-4", className)}>
      <MessageCircle size={compact ? 16 : 18} />{compact ? "Remind" : "Remind on WhatsApp"}
    </a>
  );
}
