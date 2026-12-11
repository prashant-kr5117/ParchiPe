"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Ban, Check, Copy, LoaderCircle, MessageCircle, Printer, Receipt, RefreshCw } from "lucide-react";
import { BillDocument } from "@/components/BillDocument";
import { Button, Card, Empty, LinkButton, Pill, Toast, cls } from "@/components/ui";
import { billTotals, money } from "@/lib/gst";
import { useStore } from "@/lib/store";
import { syncEstimate, usePlan, useZohoStatus, zohoLabel } from "@/lib/zoho-client";
import { UpgradeNote } from "@/components/UpgradeNote";

export default function BillPage() {
  const { id } = useParams<{ id: string }>();
  const fresh = useSearchParams().get("new") === "1";
  const router = useRouter();
  const store = useStore();
  const { state } = store;
  const bill = state.bills.find((b) => b.id === id);
  const [size, setSize] = useState<"A4" | "80mm">(state.business.printSize);
  const [toast, setToast] = useState<string | null>(fresh ? "Bill saved" : null);
  const { status: zohoStatus } = useZohoStatus();
  const [syncing, setSyncing] = useState(false);
  const zohoOk = usePlan().has("zoho");

  if (!bill) return <Card><Empty icon={<Receipt />} title="Bill not found" action={<LinkButton href="/app/bills" variant="secondary">All bills</LinkButton>} /></Card>;

  const party = state.parties.find((p) => p.id === bill.partyId);
  const t = billTotals(bill, state.business, state.parties);
  const converted = bill.convertedTo ? state.bills.find((b) => b.id === bill.convertedTo) : undefined;
  const from = bill.convertedFrom ? state.bills.find((b) => b.id === bill.convertedFrom) : undefined;
  const doc = bill.docId ? state.docs.find((d) => d.id === bill.docId) : undefined;

  const message = `${state.business.name}\n${bill.type === "invoice" ? "Tax invoice" : "Estimate"} ${bill.number}\nAmount: ${money(t.total)}\nUPI: ${state.business.upiId}\nThank you!`;
  const phone = party?.phone?.replace(/\D/g, "");

  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: bill!.number, text: message }); return; } catch { /* cancelled */ }
    }
    window.open(`https://wa.me/${phone ? "91" + phone : ""}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  }

  return (
    <div>
      <div className="no-print flex flex-wrap items-start justify-between gap-4 mb-5">
        <div className="min-w-0">
          <p className="text-sm text-mute"><Link href="/app/bills" className="hover:underline">Bills</Link> / {bill.number}</p>
          <h1 className="text-[28px] font-bold tracking-tight">{party?.name}</h1>
          <div className="flex flex-wrap gap-2 mt-2">
            <Pill tone={bill.type === "invoice" ? "teal" : "gray"}>{bill.type === "invoice" ? "Tax invoice" : "Estimate"}</Pill>
            {bill.status === "cancelled" && <Pill tone="bad">Cancelled</Pill>}
            {converted && <Link href={`/app/bills/${converted.id}`}><Pill tone="ok">Converted to {converted.number}</Pill></Link>}
            {from && <Link href={`/app/bills/${from.id}`}><Pill tone="gray">From estimate {from.number}</Pill></Link>}
            {doc && <Link href={`/app/review/${doc.id}`}><Pill tone="gray">From scanned parchi</Pill></Link>}
            {bill.type === "estimate" && <Pill tone={zohoLabel(bill.zoho).tone}>Zoho Books: {zohoLabel(bill.zoho).text}</Pill>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {bill.type === "estimate" && !converted && bill.status === "final" && (
            <Button onClick={() => { const nid = store.convertToInvoice(bill.id); if (nid) router.push(`/app/bills/${nid}?new=1`); }}><Check size={16} />Make pakka bill (tax invoice)</Button>
          )}
          {bill.type === "estimate" && bill.status === "final" && !zohoOk && <UpgradeNote feature="zoho" compact />}
          {bill.type === "estimate" && bill.status === "final" && zohoOk && (
            <Button variant="secondary" disabled={syncing} onClick={async () => {
              setSyncing(true);
              const z = await syncEstimate(bill, state, zohoStatus);
              store.setZoho(bill.id, z);
              setSyncing(false);
              setToast(z.status === "error" ? z.error ?? "Sync failed" : `Sent to Zoho Books${z.status === "demo" ? " (demo)" : ""}: ${z.number}`);
            }}>{syncing ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}{bill.zoho && bill.zoho.status !== "error" ? "Resync to Zoho" : "Sync to Zoho Books"}</Button>
          )}
          <Button variant="secondary" onClick={share}><MessageCircle size={16} />Share on WhatsApp</Button>
          <Button variant="secondary" onClick={() => window.print()}><Printer size={16} />Print or save PDF</Button>
          <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(message).then(() => setToast("Bill summary copied")); }}><Copy size={16} />Copy</Button>
          {bill.status === "final" && <Button variant="danger" onClick={() => { if (window.confirm(`Cancel ${bill.number}? It stays in your records, marked cancelled.`)) store.cancelBill(bill.id); }}><Ban size={16} />Cancel bill</Button>}
        </div>
      </div>

      <div className="no-print flex items-center gap-2 mb-4">
        <span className="text-sm font-semibold text-mute">Print size</span>
        {(["A4", "80mm"] as const).map((s) => (
          <button key={s} onClick={() => setSize(s)} className={cls("px-3 h-9 rounded-lg text-sm font-semibold border", size === s ? "bg-navy text-white border-navy" : "border-line bg-white hover:bg-soft")}>{s === "A4" ? "A4" : "Thermal 80 mm"}</button>
        ))}
      </div>

      <BillDocument bill={bill} business={state.business} parties={state.parties} size={size} />
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
