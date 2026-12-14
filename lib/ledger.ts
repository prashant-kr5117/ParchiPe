import { billTotals } from "./gst";
import type { Bill, Party, State } from "./types";

/**
 * Udhaar (credit) maths. Payments are matched to a customer's invoices oldest first,
 * unless a payment names its bill. Whatever is left unpaid on an invoice is udhaar.
 */

export const DAY = 86_400_000;

export function daysBetween(a: string, b: string) {
  return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / DAY);
}

export function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export interface OpenBill {
  bill: Bill;
  total: number;
  paid: number;
  due: number; // still to collect
  dueDate: string;
  overdueDays: number; // > 0 when past the due date
  ageDays: number; // since the bill date
}

export interface PartyLedger {
  party: Party;
  billed: number;
  paid: number;
  balance: number; // > 0: customer owes the shop
  open: OpenBill[];
  oldestDays: number;
  overdue: number; // amount past due date
  lastPayment?: string;
  lastReminder?: string;
}

export function dueDateOf(bill: Bill, party: Party | undefined) {
  return bill.dueDate ?? addDays(bill.date, party?.creditDays ?? 15);
}

/** Every customer's udhaar, worked out from bills and payments. */
export function ledgers(state: State, today: string): Map<string, PartyLedger> {
  const out = new Map<string, PartyLedger>();
  const invoices = state.bills.filter((b) => b.type === "invoice" && b.status === "final");
  for (const party of state.parties.filter((p) => p.type === "customer")) {
    const mine = invoices.filter((b) => b.partyId === party.id).sort((a, b) => a.date.localeCompare(b.date));
    const pays = state.payments.filter((p) => p.partyId === party.id);
    const rows = mine.map((bill) => ({ bill, total: billTotals(bill, state.business, state.parties).total, paid: 0 }));
    // payments against a named bill first, then the rest oldest-first
    let loose = 0;
    for (const p of pays) {
      const r = p.billId ? rows.find((x) => x.bill.id === p.billId) : undefined;
      if (r) {
        const take = Math.min(p.amount, r.total - r.paid);
        r.paid += take;
        loose += p.amount - take;
      } else loose += p.amount;
    }
    for (const r of rows) {
      if (loose <= 0) break;
      const take = Math.min(loose, r.total - r.paid);
      r.paid += take;
      loose -= take;
    }
    const open: OpenBill[] = rows.filter((r) => r.total - r.paid > 0.5).map((r) => {
      const dueDate = dueDateOf(r.bill, party);
      return { ...r, due: r.total - r.paid, dueDate, overdueDays: Math.max(0, daysBetween(dueDate, today)), ageDays: daysBetween(r.bill.date, today) };
    });
    const billed = rows.reduce((a, r) => a + r.total, 0);
    const paid = pays.reduce((a, p) => a + p.amount, 0);
    const lastPayment = pays.map((p) => p.date).sort().at(-1);
    const lastReminder = state.reminders.filter((r) => r.partyId === party.id).map((r) => r.at).sort().at(-1);
    out.set(party.id, {
      party, billed, paid, balance: billed - paid, open,
      oldestDays: open.length ? Math.max(...open.map((o) => o.ageDays)) : 0,
      overdue: open.filter((o) => o.overdueDays > 0).reduce((a, o) => a + o.due, 0),
      lastPayment, lastReminder,
    });
  }
  return out;
}

/** Amount still unpaid on one bill. */
export function billDue(state: State, bill: Bill, today: string) {
  if (bill.type !== "invoice" || bill.status !== "final") return 0;
  return ledgers(state, today).get(bill.partyId)?.open.find((o) => o.bill.id === bill.id)?.due ?? 0;
}

export interface Ageing { b0_30: number; b31_60: number; b60: number; total: number }

export function ageing(list: PartyLedger[]): Ageing {
  const a: Ageing = { b0_30: 0, b31_60: 0, b60: 0, total: 0 };
  for (const l of list) for (const o of l.open) {
    if (o.ageDays <= 30) a.b0_30 += o.due; else if (o.ageDays <= 60) a.b31_60 += o.due; else a.b60 += o.due;
    a.total += o.due;
  }
  return a;
}

/** UPI payment link: opens any UPI app with the amount filled in. */
export function upiLink(upiId: string, name: string, amount: number, note: string) {
  const q = new URLSearchParams({ pa: upiId, pn: name, am: amount.toFixed(2), cu: "INR", tn: note.slice(0, 50) });
  return `upi://pay?${q.toString()}`;
}

export function waLink(phone: string | undefined, text: string) {
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  return `https://wa.me/${digits ? "91" + digits : ""}?text=${encodeURIComponent(text)}`;
}
