"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, CircleAlert, FileText, Plus, Receipt, Trash2 } from "lucide-react";
import { Parchi } from "@/components/Parchi";
import { InvoicePayModal } from "@/components/Money";
import { Button, Card, Empty, Field, LinkButton, MatchBadge, Modal, Pill, cls } from "@/components/ui";
import { isInterstate, money, totals } from "@/lib/gst";
import { matchLine } from "@/lib/match";
import { uid, useStore } from "@/lib/store";
import type { BillLine, DocLine, Item, Unit } from "@/lib/types";
import { tx } from "@/lib/tx";

const UNITS: Unit[] = ["PCS", "BOX", "KG", "BAG", "LTR", "PKT", "DOZ", "TON", "MTR", "FT", "SET", "ROLL"];

export default function Review() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const store = useStore();
  const { state } = store;
  const doc = state.docs.find((d) => d.id === id);
  const [active, setActive] = useState(0);
  const [newItemFor, setNewItemFor] = useState<DocLine | null>(null);
  const [asking, setAsking] = useState(false);

  const party = state.parties.find((p) => p.id === doc?.partyId);
  const counts = useMemo(() => {
    const c = { exact: 0, possible: 0, unmatched: 0, approved: 0 };
    doc?.lines.forEach((l) => { c[l.status]++; if (l.approved && l.itemId) c.approved++; });
    return c;
  }, [doc]);

  const preview = useMemo(() => {
    if (!doc) return null;
    const lines: BillLine[] = doc.lines.filter((l) => l.approved && l.itemId).map((l) => {
      const it = state.items.find((i) => i.id === l.itemId)!;
      return { itemId: it.id, name: it.name, hsn: it.hsn, qty: l.qty, unit: l.unit, rate: l.rate, gst: it.gst };
    });
    return totals(lines, isInterstate(state.business, party));
  }, [doc, state.items, state.business, party]);

  if (!doc) return <Card><Empty icon={<FileText />} title={tx("Document not found")} sub={tx("It may have been deleted.")} action={<LinkButton href="/app/documents" variant="secondary">{tx("All documents")}</LinkButton>} /></Card>;

  if (doc.status === "processing") {
    return <Card><Empty icon={<FileText />} title={tx("Still reading this parchi")} sub={tx("Reading was interrupted. Run it again to continue.")}
      action={<Button onClick={() => store.finishReading(doc.id)}>{tx("Finish reading")}</Button>} /></Card>;
  }

  const billed = doc.status === "billed";
  const bill = state.bills.find((b) => b.id === doc.billId);
  const unapproved = doc.lines.length - counts.approved;

  function make(type: "estimate" | "invoice", paid?: { amount: number; mode: "cash" | "upi" | "bank" | "cheque" }) {
    if (type === "invoice" && !asking) return setAsking(true);
    setAsking(false);
    const billId = store.billFromDoc(doc!.id, type, paid);
    if (billId) router.push(`/app/bills/${billId}?new=1`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div className="min-w-0">
          <p className="text-sm text-mute"><Link href="/app/documents" className="hover:underline">{tx("Documents")}</Link> {tx("/ Review")}</p>
          <h1 className="text-[28px] font-bold tracking-tight truncate">{doc.name}</h1>
          <div className="flex flex-wrap gap-2 mt-2">
            <Pill tone="ok">{counts.exact} exact</Pill>
            <Pill tone="warn">{counts.possible} need a look</Pill>
            <Pill tone="bad">{counts.unmatched} not matched</Pill>
            <Pill tone="gray">{counts.approved} of {doc.lines.length} approved</Pill>
          </div>
        </div>
        {!billed && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => store.approveAllExact(doc.id)}><Check size={16} />{tx("Approve all exact")}</Button>
          </div>
        )}
      </div>

      {billed && (
        <div className="mb-5 rounded-xl bg-ok-50 text-ok px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="font-semibold">This parchi is billed{bill ? ` as ${bill.number}` : ""}.</span>
          {bill && <LinkButton href={`/app/bills/${bill.id}`} variant="secondary">{tx("Open bill")}</LinkButton>}
        </div>
      )}

      <div className="grid xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6 items-start">
        <Card className="p-4 xl:sticky xl:top-24">
          <p className="text-sm font-semibold text-mute mb-3">{tx("Original")}</p>
          {doc.image
            ? <img src={doc.image} alt="Uploaded parchi" className="w-full rounded-lg border border-line" />
            : <Parchi sample={doc.sample} highlight={active} className="w-full h-auto" />}
          {doc.image && doc.readBy === "sample" && <p className="text-xs text-mute mt-2">{tx("We could not read this photo, so the lines below come from a sample parchi. Try a sharper, well-lit photo.")}</p>}
          {doc.readBy === "ocr" && <p className="text-xs text-ok mt-2">Read on this device from this photo (free reader). Check the highlighted lines.</p>}
          {doc.readBy === "ai" && <p className="text-xs text-ok mt-2">{tx("Read by AI from this photo. Check the highlighted lines.")}</p>}
        </Card>

        <div className="space-y-4 min-w-0">
          <Card className="p-4 sm:p-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label={tx("Bill to")} hint={doc.partyHint ? <>Written on parchi: <span className="font-hand text-base text-ink">{doc.partyHint}</span></> : undefined}>
                <select id="party" className="field" value={doc.partyId ?? ""} disabled={billed} onChange={(e) => store.setDocParty(doc.id, e.target.value)}>
                  <option value="">{tx("Choose customer…")}</option>
                  {state.parties.filter((p) => p.type === "customer").map((p) => <option key={p.id} value={p.id}>{p.name}{p.gstin ? "" : " (no GSTIN)"}</option>)}
                </select>
              </Field>
              <div className="text-sm">
                <span className="label">{tx("Tax")}</span>
                {party ? <p className="pt-2">{isInterstate(state.business, party) ? "Other state: IGST" : "Same state: CGST + SGST"} · {party.state}</p> : <p className="pt-2 text-mute">{tx("Choose a customer to set the tax.")}</p>}
              </div>
            </div>
          </Card>

          {doc.lines.map((l, i) => (
            <LineCard key={l.id} line={l} index={i} items={state.items} active={active === i} disabled={billed}
              onFocus={() => setActive(i)}
              onChange={(p) => store.updateLine(doc.id, l.id, p)}
              onChoose={(itemId) => store.chooseItem(doc.id, l.id, itemId)}
              onApprove={(v) => store.approveLine(doc.id, l.id, v)}
              onRemove={() => store.removeLine(doc.id, l.id)}
              onNewItem={() => setNewItemFor(l)} />
          ))}

          {!billed && preview && (
            <Card className="p-5 md:sticky md:bottom-4 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="tnum">
                  <p className="text-sm text-mute">{counts.approved} approved lines · taxable {money(preview.taxable)} · GST {money(preview.cgst + preview.sgst + preview.igst)}</p>
                  <p className="text-2xl font-bold">{money(preview.total)}</p>
                  {unapproved > 0 && <p className="text-xs text-warn flex items-center gap-1 mt-0.5"><CircleAlert size={13} />{unapproved} line{unapproved > 1 ? "s" : ""} not approved will be left out</p>}
                  {!doc.partyId && <p className="text-xs text-bad mt-0.5">{tx("Choose who the bill is for.")}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant={doc.intent === "invoice" ? "secondary" : "primary"} disabled={!doc.partyId || !counts.approved} onClick={() => make("estimate")}><FileText size={16} />{tx("Create estimate")}</Button>
                  <Button variant={doc.intent === "invoice" ? "primary" : "secondary"} disabled={!doc.partyId || !counts.approved} onClick={() => setAsking(true)}><Receipt size={16} />{tx("Create tax invoice")}</Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      <NewItemModal line={newItemFor} onClose={() => setNewItemFor(null)} onSave={(item) => {
        store.upsertItem(item);
        if (newItemFor) store.chooseItem(doc.id, newItemFor.id, item.id);
        setNewItemFor(null);
      }} />
      {asking && <InvoicePayModal open total={preview?.total ?? 0} partyName={party?.name} onClose={() => setAsking(false)} onConfirm={(paid) => make("invoice", paid)} />}
    </div>
  );
}

function LineCard({ line, index, items, active, disabled, onFocus, onChange, onChoose, onApprove, onRemove, onNewItem }: {
  line: DocLine; index: number; items: Item[]; active: boolean; disabled: boolean;
  onFocus(): void; onChange(p: Partial<DocLine>): void; onChoose(id: string): void; onApprove(v: boolean): void; onRemove(): void; onNewItem(): void;
}) {
  const candidates = useMemo(() => matchLine(line.raw, line.unit, line.rate, items).candidates.map((c) => c.itemId), [line.raw, line.unit, line.rate, items]);
  const ordered = [...candidates.map((id) => items.find((i) => i.id === id)!).filter(Boolean), ...items.filter((i) => !candidates.includes(i.id))];
  const border = { exact: "border-l-ok", possible: "border-l-warn", unmatched: "border-l-bad" }[line.status];

  return (
    <div onFocusCapture={onFocus} onMouseEnter={onFocus} className={cls("bg-white border border-line border-l-4 rounded-2xl p-4 sm:p-5", border, active && "ring-2 ring-teal/25")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-mute font-semibold">Line {index + 1} · read with {Math.round(line.confidence * 100)}% confidence</p>
          <p className="font-hand text-[22px] leading-tight mt-0.5">{line.raw}</p>
        </div>
        <div className="flex items-center gap-2">
          <MatchBadge status={line.status} />
          {!disabled && <button onClick={onRemove} className="size-9 grid place-items-center rounded-lg text-mute hover:bg-soft hover:text-bad" aria-label={`Remove line ${index + 1}`}><Trash2 size={16} /></button>}
        </div>
      </div>

      <div className="grid sm:grid-cols-[minmax(0,1fr)_90px_100px_110px] gap-3 mt-4">
        <Field label={tx("Your item")}>
          <select id={`item-${line.id}`} className="field" disabled={disabled} value={line.itemId ?? ""} onChange={(e) => e.target.value === "__new" ? onNewItem() : onChoose(e.target.value)}>
            <option value="">{tx("Not mapped")}</option>
            {ordered.map((it) => <option key={it.id} value={it.id}>{it.name} · {it.sku}</option>)}
            <option value="__new">{tx("+ Add as a new item…")}</option>
          </select>
        </Field>
        <Field label={tx("Qty")}><input id={`qty-${line.id}`} type="number" min={0} step="any" className="field tnum" disabled={disabled} value={line.qty} onChange={(e) => onChange({ qty: Number(e.target.value) })} /></Field>
        <Field label={tx("Unit")}>
          <select id={`unit-${line.id}`} className="field" disabled={disabled} value={line.unit} onChange={(e) => onChange({ unit: e.target.value as Unit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
        </Field>
        <Field label={tx("Rate ₹")}><input id={`rate-${line.id}`} type="number" min={0} step="any" className="field tnum" disabled={disabled} value={line.rate} onChange={(e) => onChange({ rate: Number(e.target.value) })} /></Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {line.reasons.map((r) => {
            const bad = /differs|higher|lower|not written|No item|vs|written, item/.test(r);
            return <li key={r} className={cls("flex items-center gap-1", bad ? "text-warn" : "text-ok")}>{bad ? <CircleAlert size={14} /> : <Check size={14} />}{r}</li>;
          })}
        </ul>
        <div className="flex items-center gap-3">
          <span className="font-semibold tnum whitespace-nowrap">{money(line.qty * line.rate)}</span>
          {!disabled && (
            line.status === "unmatched" && !line.itemId
              ? <Button variant="secondary" onClick={onNewItem}><Plus size={16} />{tx("New item")}</Button>
              : <Button variant={line.approved ? "primary" : "secondary"} disabled={!line.itemId} onClick={() => onApprove(!line.approved)}>
                  <Check size={16} />{line.approved ? "Approved" : "Approve"}
                </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function NewItemModal({ line, onClose, onSave }: { line: DocLine | null; onClose(): void; onSave(i: Item): void }) {
  return (
    <Modal open={!!line} onClose={onClose} title={tx("Add a new item")}>
      {line && <NewItemForm key={line.id} line={line} onSave={onSave} />}
    </Modal>
  );
}

function NewItemForm({ line, onSave }: { line: DocLine; onSave(i: Item): void }) {
  const [f, setF] = useState({ name: "", nameHi: line.raw, sku: "", hsn: "", unit: line.unit, rate: line.rate, gst: 5 });
  const [err, setErr] = useState("");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!f.name.trim() || !f.sku.trim()) return setErr("Name and SKU are needed.");
      if (!/^\d{4,8}$/.test(f.hsn)) return setErr("HSN should be 4 to 8 digits.");
      onSave({ id: uid("it"), name: f.name.trim(), nameHi: f.nameHi, sku: f.sku.trim().toUpperCase(), hsn: f.hsn, unit: f.unit, rate: Number(f.rate), gst: Number(f.gst), aliases: [line.raw] });
    }}>
      <p className="text-sm text-mute">{tx("Written on parchi:")} <span className="font-hand text-lg text-ink">{line.raw}</span></p>
      <Field label={tx("Item name (English)")}><input id="ni-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Madhur Sugar 50 kg bag" autoFocus /></Field>
      <Field label={tx("Hindi name")}><input id="ni-hi" className="field" value={f.nameHi} onChange={(e) => setF({ ...f, nameHi: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={tx("SKU")}><input id="ni-sku" className="field" value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} placeholder="SUG-50KG" /></Field>
        <Field label={tx("HSN")}><input id="ni-hsn" className="field" inputMode="numeric" value={f.hsn} onChange={(e) => setF({ ...f, hsn: e.target.value })} placeholder="1701" /></Field>
        <Field label={tx("Unit")}><select id="ni-unit" className="field" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as Unit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
        <Field label={tx("Rate ₹ (before GST)")}><input id="ni-rate" type="number" className="field" value={f.rate} onChange={(e) => setF({ ...f, rate: Number(e.target.value) })} /></Field>
        <Field label={tx("GST %")}><select id="ni-gst" className="field" value={f.gst} onChange={(e) => setF({ ...f, gst: Number(e.target.value) })}>{[0, 5, 18, 40].map((g) => <option key={g} value={g}>{g}%</option>)}</select></Field>
      </div>
      {err && <p className="text-bad text-sm" role="alert">{err}</p>}
      <Button className="w-full">{tx("Save item and use it")}</Button>
    </form>
  );
}
