"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Ban, Check, CheckCircle2, Copy, LoaderCircle, MessageCircle, Printer, Receipt, RefreshCw, Send, ThumbsDown, Wallet } from "lucide-react";
import { BillDocument } from "@/components/BillDocument";
import { MODES, PaymentModal } from "@/components/Money";
import { Button, Card, Chips, Empty, LinkButton, Modal, Pill, Toast, cls } from "@/components/ui";
import { billTotals, money, money0 } from "@/lib/gst";
import { billDue, upiLink, waLink } from "@/lib/ledger";
import { BILL_WORDS } from "@/lib/i18n";
import { todayISO } from "@/lib/seed";
import { can } from "@/lib/roles";
import { useStore } from "@/lib/store";
import { syncEstimate, usePlan, useZohoStatus, zohoLabel } from "@/lib/zoho-client";
import { UpgradeNote } from "@/components/UpgradeNote";
import type { Business, EstStatus } from "@/lib/types";
import { tx } from "@/lib/tx";

const LOST_REASONS = ["Price too high", "Item not in stock", "Bought from another shop", "Wanted another brand", "Customer delayed the work"];
const EST_LABEL: Record<EstStatus, string> = { draft: "Draft", sent: "Sent", accepted: "Accepted", lost: "Lost" };

export default function BillPage() {
  const { id } = useParams<{ id: string }>();
  const fresh = useSearchParams().get("new") === "1";
  const router = useRouter();
  const store = useStore();
  const { state } = store;
  const bill = state.bills.find((b) => b.id === id);
  const [size, setSize] = useState<Business["printSize"]>(state.business.printSize);
  const [toast, setToast] = useState<string | null>(fresh ? "Bill saved" : null);
  const { status: zohoStatus } = useZohoStatus();
  const [syncing, setSyncing] = useState(false);
  const [pay, setPay] = useState(false);
  const [lost, setLost] = useState(false);
  const zohoOk = usePlan().has("zoho");

  if (!bill) return <Card><Empty icon={<Receipt />} title={tx("Bill not found")} action={<LinkButton href="/app/bills" variant="secondary">{tx("All bills")}</LinkButton>} /></Card>;

  const party = state.parties.find((p) => p.id === bill.partyId);
  const t = billTotals(bill, state.business, state.parties);
  const converted = bill.convertedTo ? state.bills.find((b) => b.id === bill.convertedTo) : undefined;
  const from = bill.convertedFrom ? state.bills.find((b) => b.id === bill.convertedFrom) : undefined;
  const doc = bill.docId ? state.docs.find((d) => d.id === bill.docId) : undefined;
  const isInv = bill.type === "invoice";
  const live = bill.status === "final";
  const due = isInv && live ? billDue(state, bill, todayISO()) : 0;
  const paid = isInv ? Math.max(0, t.total - due) : 0;
  const pays = state.payments.filter((p) => p.billId === bill.id);
  const est: EstStatus | undefined = !isInv ? (converted ? "accepted" : bill.estStatus ?? "draft") : undefined;

  const b = state.business;
  const w = BILL_WORDS[party?.lang ?? state.lang] ?? BILL_WORDS.en;
  const payLine = isInv && due > 0 && b.upiId ? `\n${w.pay} ${money0(due)}: ${upiLink(b.upiId, b.name, due, bill.number)}` : "";
  const message = `${b.name}\n${isInv ? w.inv : w.est} ${bill.number} · ${bill.date.split("-").reverse().join("/")}\n` +
    bill.lines.slice(0, 12).map((l) => `• ${l.name} × ${l.qty} ${l.unit}`).join("\n") +
    `\n${w.total}: ${money(t.total)}${isInv && paid > 0 && due > 0 ? `\n${w.paid}: ${money(paid)} · ${w.bal}: ${money(due)}` : ""}${payLine}\n\n${w.thanks}`;

  function share() {
    store.markSent(bill!.id);
    window.open(waLink(party?.phone, message), "_blank", "noopener");
  }

  return (
    <div>
      <div className="no-print">
        <Link href={isInv ? "/app/bills" : "/app/estimates"} className="inline-flex items-center gap-1.5 text-sm font-semibold text-mute hover:text-ink mb-4"><ArrowLeft size={16} />{isInv ? "Bills" : "Estimates"}</Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-mute font-semibold">{tx(isInv ? "Tax invoice" : "Estimate")} · {bill.number}</p>
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight">{party ? <Link href={`/app/parties/${party.id}`} className="hover:underline">{party.name}</Link> : "—"}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              {!live && <Pill tone="bad">{tx("Cancelled")}</Pill>}
              {isInv && live && (due <= 0.5 ? <Pill tone="ok">{tx("Paid")}</Pill> : paid > 0 ? <Pill tone="warn">Part paid · {money0(due)} due</Pill> : <Pill tone="bad">{tx("Unpaid · on udhaar")}</Pill>)}
              {est && <Pill tone={est === "lost" ? "bad" : est === "accepted" ? "ok" : "violet"}>{tx(EST_LABEL[est])}{est === "lost" && bill.lostReason ? `: ${tx(bill.lostReason ?? "")}` : ""}</Pill>}
              {converted && <Link href={`/app/bills/${converted.id}`}><Pill tone="ok">Made pakka: {converted.number}</Pill></Link>}
              {from && <Link href={`/app/bills/${from.id}`}><Pill tone="gray">From estimate {from.number}</Pill></Link>}
              {doc && <Link href={`/app/review/${doc.id}`}><Pill tone="gray">{tx("From scanned parchi")}</Pill></Link>}
              {bill.sentAt && <Pill tone="gray">Shared {bill.sentAt.slice(0, 10).split("-").reverse().join("/")}</Pill>}
              {!isInv && <Pill tone={zohoLabel(bill.zoho).tone}>Zoho: {zohoLabel(bill.zoho).text}</Pill>}
            </div>
          </div>
          <p className="text-[28px] font-bold tnum">{money(t.total)}</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-4 mt-5">
          {isInv && live && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-bold">{tx("Payment")}</p>
                {due > 0.5 && <Button onClick={() => setPay(true)} className="min-h-10 h-10 text-sm"><Wallet size={16} />{tx("Record payment")}</Button>}
              </div>
              <div className="mt-3 h-2.5 rounded-full bg-soft overflow-hidden"><div className="h-full bg-ok" style={{ width: `${(paid / Math.max(t.total, 1)) * 100}%` }} /></div>
              <div className="flex justify-between text-sm mt-2 tnum"><span>{tx("Paid")} <b className="text-ok">{money0(paid)}</b></span><span>{tx("Due")} <b className={due > 0.5 ? "text-bad" : ""}>{money0(due)}</b></span></div>
              {pays.length > 0 && (
                <ul className="mt-3 border-t border-line pt-2 text-sm">
                  {pays.map((p) => <li key={p.id} className="flex justify-between py-1"><span className="text-mute">{p.date.split("-").reverse().join("/")} · {MODES.find((m) => m.v === p.mode)?.label}</span><span className="tnum font-semibold">{money0(p.amount)}</span></li>)}
                </ul>
              )}
            </Card>
          )}

          {!isInv && live && (
            <Card className="p-5">
              <p className="font-bold">{tx("Where is this estimate?")}</p>
              {converted ? (
                <p className="mt-2 text-sm flex items-center gap-2 text-ok font-semibold"><CheckCircle2 size={18} />Won: made into tax invoice {converted.number}</p>
              ) : (
                <>
                  <div className="mt-3">
                    <Chips<EstStatus> value={est!} onChange={(v) => (v === "lost" ? setLost(true) : store.setEstStatus(bill.id, v))} options={(Object.keys(EST_LABEL) as EstStatus[]).map((v) => ({ v, label: EST_LABEL[v] }))} />
                  </div>
                  <Button className="w-full mt-4 h-12" onClick={() => { const nid = store.convertToInvoice(bill.id); if (nid) router.push(`/app/bills/${nid}?new=1`); }}><Check size={18} />Make pakka bill (tax invoice)</Button>
                </>
              )}
            </Card>
          )}

          <Card className="p-5">
            <p className="font-bold">{tx("Send or print")}</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button onClick={share} className="col-span-2 inline-flex items-center justify-center gap-2 h-12 rounded-xl text-white font-semibold bg-[#1aa457] hover:bg-[#168f4b]"><MessageCircle size={18} />Send on WhatsApp{isInv && due > 0 ? " with UPI link" : ""}</button>
              <Button variant="secondary" onClick={() => window.print()}><Printer size={16} />{tx("Print / PDF")}</Button>
              <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(message).then(() => { store.markSent(bill.id); setToast("Copied. Paste it in any chat."); }); }}><Copy size={16} />{tx("Copy text")}</Button>
            </div>
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-sm font-semibold text-mute">{tx("Paper")}</span>
              {(["A4", "80mm", "58mm"] as const).map((s) => (
                <button key={s} onClick={() => setSize(s)} className={cls("px-3 h-9 rounded-lg text-sm font-semibold border", size === s ? "bg-navy text-white border-navy" : "border-line bg-white hover:bg-soft")}>{s === "A4" ? "A4" : `Thermal ${s.replace("mm", " mm")}`}</button>
              ))}
            </div>
          </Card>
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          {!isInv && live && !zohoOk && <UpgradeNote feature="zoho" compact />}
          {!isInv && live && zohoOk && (
            <Button variant="secondary" disabled={syncing} onClick={async () => {
              setSyncing(true);
              const z = await syncEstimate(bill, state, zohoStatus);
              store.setZoho(bill.id, z);
              setSyncing(false);
              setToast(z.status === "error" ? z.error ?? "Sync failed" : `Sent to Zoho Books${z.status === "demo" ? " (demo)" : ""}: ${z.number}`);
            }}>{syncing ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}{bill.zoho && bill.zoho.status !== "error" ? "Resync to Zoho" : "Sync to Zoho Books"}</Button>
          )}
          {!isInv && live && !converted && est !== "sent" && <Button variant="ghost" onClick={() => store.setEstStatus(bill.id, "sent")}><Send size={16} />{tx("Mark as sent")}</Button>}
          {live && can(store.cloud.role, "cancelBills") && <Button variant="danger" onClick={() => { if (window.confirm(`Cancel ${bill.number}? It stays in your records, marked cancelled.`)) store.cancelBill(bill.id); }}><Ban size={16} />{tx("Cancel bill")}</Button>}
        </div>
        <p className="text-sm font-semibold text-mute mt-6 mb-2">{tx("Preview")}</p>
      </div>

      <BillDocument bill={bill} business={state.business} parties={state.parties} size={size} due={isInv ? due : t.total} />

      {pay && party && <PaymentModal open onClose={() => setPay(false)} party={party} billId={bill.id} suggested={due} onSaved={(n) => setToast(`${money0(n)} saved`)} />}
      <Modal open={lost} onClose={() => setLost(false)} title={tx("Why was it lost?")}>
        <div className="grid gap-2">
          {LOST_REASONS.map((r) => (
            <button key={r} onClick={() => { store.setEstStatus(bill.id, "lost", r); setLost(false); setToast("Marked lost. It counts in Insights."); }} className="h-12 px-4 rounded-xl border border-line text-left font-semibold hover:bg-soft flex items-center gap-3"><ThumbsDown size={16} className="text-mute" />{tx(r)}</button>
          ))}
        </div>
      </Modal>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
