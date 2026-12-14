"use client";

import { useState } from "react";
import { Banknote, Building2, CreditCard, MessageCircle, Smartphone } from "lucide-react";
import { Button, Field, Modal, cls } from "./ui";
import { money0 } from "@/lib/gst";
import { upiLink, waLink, type PartyLedger } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { Business, Lang, Party, PayMode } from "@/lib/types";
import { tx } from "@/lib/tx";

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
          <m.icon size={18} />{tx(m.label)}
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
        <Field label={tx("Amount received (₹)")}>
          <input id="pay-amount" className="field text-[22px] font-bold tnum h-14" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} autoFocus />
        </Field>
        {suggested ? (
          <div className="flex gap-2 flex-wrap">
            {[suggested, suggested / 2].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => (
              <button key={v} type="button" className="chip" onClick={() => setAmount(String(Math.round(v)))}>{v === suggested ? "Full" : "Half"} · {money0(v)}</button>
            ))}
          </div>
        ) : null}
        <Field label={tx("How was it paid?")}><ModePicker value={mode} onChange={setMode} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={tx("Date")}><input id="pay-date" type="date" className="field" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label={tx("Note (optional)")}><input id="pay-note" className="field" value={note} placeholder="UPI ref, cheque no." onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        {err && <p className="text-bad text-sm" role="alert">{err}</p>}
        <Button className="w-full h-12">{tx("Save payment")}</Button>
      </form>
    </Modal>
  );
}

/** Greeting, "your balance at {shop} is {amount}", "pay by UPI", "thank you" in each language. */
const REMIND: Record<Lang, { hi: (n: string) => string; due: (shop: string, amt: string) => string; upi: string; thanks: string }> = {
  en: { hi: (n) => `Namaste ${n} ji,`, due: (s, a) => `A friendly reminder from ${s}. Your balance is ${a}:`, upi: "Pay by UPI", thanks: "Thank you" },
  hi: { hi: (n) => `नमस्ते ${n} जी,`, due: (s, a) => `${s} में आपका ${a} बकाया है:`, upi: "UPI से भुगतान करें", thanks: "धन्यवाद" },
  gu: { hi: (n) => `નમસ્તે ${n} જી,`, due: (s, a) => `${s} માં આપનું ${a} બાકી છે:`, upi: "UPI થી ચૂકવણી કરો", thanks: "આભાર" },
  mr: { hi: (n) => `नमस्कार ${n} जी,`, due: (s, a) => `${s} येथे आपली ${a} रक्कम बाकी आहे:`, upi: "UPI ने पैसे भरा", thanks: "धन्यवाद" },
  pa: { hi: (n) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${n} ਜੀ,`, due: (s, a) => `${s} ਵਿੱਚ ਤੁਹਾਡਾ ${a} ਬਾਕੀ ਹੈ:`, upi: "UPI ਨਾਲ ਭੁਗਤਾਨ ਕਰੋ", thanks: "ਧੰਨਵਾਦ" },
  bn: { hi: (n) => `নমস্কার ${n},`, due: (s, a) => `${s}-এ আপনার ${a} বাকি আছে:`, upi: "UPI দিয়ে পেমেন্ট করুন", thanks: "ধন্যবাদ" },
  ta: { hi: (n) => `வணக்கம் ${n},`, due: (s, a) => `${s} கடையில் உங்கள் நிலுவை ${a}:`, upi: "UPI மூலம் செலுத்துங்கள்", thanks: "நன்றி" },
  te: { hi: (n) => `నమస్కారం ${n} గారు,`, due: (s, a) => `${s} లో మీ బాకీ ${a}:`, upi: "UPI ద్వారా చెల్లించండి", thanks: "ధన్యవాదాలు" },
  kn: { hi: (n) => `ನಮಸ್ಕಾರ ${n} ಅವರೇ,`, due: (s, a) => `${s} ನಲ್ಲಿ ನಿಮ್ಮ ಬಾಕಿ ${a}:`, upi: "UPI ಮೂಲಕ ಪಾವತಿಸಿ", thanks: "ಧನ್ಯವಾದಗಳು" },
};

export function reminderText(b: Business, l: PartyLedger, lang: Lang) {
  const w = REMIND[l.party.lang ?? lang] ?? REMIND.en;
  const lines = l.open.slice(0, 6).map((o) => `• ${o.bill.number} (${o.bill.date.split("-").reverse().join("/")}): ${money0(o.due)}`).join("\n");
  const pay = b.upiId ? upiLink(b.upiId, b.name, l.balance, `Payment to ${b.name}`) : "";
  return `${w.hi(l.party.name)}\n${w.due(b.name, money0(l.balance))}\n${lines}${b.upiId ? `\n\n${w.upi}: ${b.upiId}${pay ? `\n${pay}` : ""}` : ""}\n\n${w.thanks} 🙏`;
}

/** Opens WhatsApp with the reminder filled in and writes it to the reminder log. */
export function RemindButton({ ledger, compact, className }: { ledger: PartyLedger; compact?: boolean; className?: string }) {
  const { state, logReminder } = useStore();
  return (
    <a href={waLink(ledger.party.phone, reminderText(state.business, ledger, state.lang))} target="_blank" rel="noopener"
      onClick={() => logReminder({ partyId: ledger.party.id, channel: "whatsapp", amount: ledger.balance, note: "WhatsApp reminder with UPI link" })}
      className={cls("inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-white bg-[#1aa457] hover:bg-[#168f4b] transition-colors", compact ? "h-10 px-3 text-sm" : "h-11 px-4", className)}>
      <MessageCircle size={compact ? 16 : 18} />{tx(compact ? "Remind" : "Remind on WhatsApp")}
    </a>
  );
}

/** Asked when a tax invoice is made: paid in full, part paid, or on udhaar. */
export function InvoicePayModal({ open, total, partyName, onClose, onConfirm }: {
  open: boolean; total: number; partyName?: string; onClose(): void; onConfirm(paid?: { amount: number; mode: PayMode }): void;
}) {
  const [how, setHow] = useState<"full" | "part" | "credit">("full");
  const [mode, setMode] = useState<PayMode>("cash");
  const [part, setPart] = useState("");
  const [err, setErr] = useState("");
  return (
    <Modal open={open} onClose={onClose} title={`How is ${partyName ?? "the customer"} paying?`}>
      <p className="text-mute text-sm">{tx("Bill total")}</p>
      <p className="text-[30px] font-bold tnum -mt-1">{money0(total)}</p>
      <div className="grid grid-cols-3 gap-2 mt-4">
        {([["full", "Paid in full"], ["part", "Part paid"], ["credit", "Udhaar"]] as const).map(([v, label]) => (
          <button key={v} type="button" onClick={() => setHow(v)} className={cls("h-14 rounded-xl border-2 font-semibold text-[15px]", how === v ? (v === "credit" ? "border-bad bg-bad-50 text-bad" : "border-teal bg-teal-50 text-teal-dark") : "border-line hover:bg-soft")}>{label}</button>
        ))}
      </div>
      {how === "part" && (
        <div className="mt-4"><Field label={tx("Amount received now (₹)")}><input id="inv-part" className="field text-lg font-bold tnum" inputMode="decimal" value={part} onChange={(e) => setPart(e.target.value.replace(/[^\d.]/g, ""))} autoFocus /></Field>
          {Number(part) > 0 && Number(part) < total && <p className="text-sm text-bad mt-1.5 font-semibold">{money0(total - Number(part))} goes to udhaar</p>}</div>
      )}
      {how !== "credit" && <div className="mt-4"><Field label={tx("Paid by")}><ModePicker value={mode} onChange={setMode} /></Field></div>}
      {how === "credit" && <p className="mt-4 text-sm rounded-xl bg-bad-50 text-bad p-3 font-medium">The full {money0(total)} is added to this customer&apos;s udhaar. You can send a WhatsApp reminder with a UPI link any time.</p>}
      {err && <p className="text-bad text-sm mt-3" role="alert">{err}</p>}
      <Button className="w-full h-12 mt-5" onClick={() => {
        if (how === "full") return onConfirm({ amount: total, mode });
        if (how === "credit") return onConfirm(undefined);
        const n = Number(part);
        if (!(n > 0 && n < total)) return setErr(`Enter an amount between ₹1 and ${money0(total - 1)}.`);
        onConfirm({ amount: n, mode });
      }}>{tx("Save tax invoice")}</Button>
    </Modal>
  );
}
