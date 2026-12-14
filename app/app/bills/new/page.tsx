"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Card, Field, PageHeader, cls } from "@/components/ui";
import { isInterstate, money, totals } from "@/lib/gst";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { InvoicePayModal } from "@/components/Money";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { BillLine, BillType } from "@/lib/types";
import { tx } from "@/lib/tx";

/** Make a bill by hand, without a parchi photo. */
export default function NewBillPage() {
  return <Suspense><NewBill /></Suspense>;
}

function NewBill() {
  const router = useRouter();
  const { state, createBill } = useStore();
  const [type, setType] = useState<BillType>("estimate");
  const [partyId, setPartyId] = useState(useSearchParams().get("party") ?? "");
  const [asking, setAsking] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [lines, setLines] = useState<BillLine[]>([]);
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");

  const party = state.parties.find((p) => p.id === partyId);
  const t = useMemo(() => totals(lines, isInterstate(state.business, party)), [lines, state.business, party]);

  function add(itemId: string) {
    const it = state.items.find((i) => i.id === itemId);
    if (!it) return;
    setLines((ls) => [...ls, { itemId: it.id, name: it.name, hsn: it.hsn, qty: 1, unit: it.unit, rate: it.rate, gst: it.gst }]);
    setPick("");
  }
  const set = (i: number, p: Partial<BillLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  return (
    <div className="max-w-5xl">
      <PageHeader title={tx("New bill")} sub={tx("Type a bill by hand. To bill from a photo, use Scan parchi.")} />
      <Card className="p-5">
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label={tx("Bill type")}>
            <div className="flex rounded-[10px] border border-line overflow-hidden">
              {(["estimate", "invoice"] as BillType[]).map((v) => (
                <button key={v} type="button" onClick={() => setType(v)} className={cls("flex-1 h-[42px] font-semibold text-sm", type === v ? "bg-navy text-white" : "hover:bg-soft")}>{tx(v === "estimate" ? "Estimate" : "Tax invoice")}</button>
              ))}
            </div>
          </Field>
          <Field label={tx("Customer")}>
            <select id="nb-party" className="field" value={partyId} onChange={(e) => setPartyId(e.target.value)}>
              <option value="">{tx("Choose customer…")}</option>
              {state.parties.filter((p) => p.type === "customer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label={tx("Date")}><input id="nb-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
      </Card>

      <Card className="mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm tnum min-w-[640px]">
            <thead className="bg-soft text-mute text-xs"><tr>
              <th className="text-left p-3 font-semibold">{tx("Item")}</th><th className="text-right p-3 font-semibold w-24">{tx("Qty")}</th><th className="text-right p-3 font-semibold w-28">{tx("Rate ₹")}</th>
              <th className="text-right p-3 font-semibold w-16">{tx("GST")}</th><th className="text-right p-3 font-semibold w-32">{tx("Amount")}</th><th className="w-12" /></tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="p-3 font-medium">{l.name}<span className="block text-xs text-mute">HSN {l.hsn} · {l.unit}</span></td>
                  <td className="p-2"><input aria-label={tx("Quantity")} type="number" min={0} step="any" className="field text-right" value={l.qty} onChange={(e) => set(i, { qty: Number(e.target.value) })} /></td>
                  <td className="p-2"><input aria-label={tx("Rate")} type="number" min={0} step="any" className="field text-right" value={l.rate} onChange={(e) => set(i, { rate: Number(e.target.value) })} /></td>
                  <td className="p-3 text-right">{l.gst}%</td>
                  <td className="p-3 text-right whitespace-nowrap">{money(l.qty * l.rate)}</td>
                  <td className="p-2"><button onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="size-9 grid place-items-center rounded-lg text-mute hover:text-bad hover:bg-soft" aria-label={tx("Remove line")}><Trash2 size={16} /></button></td>
                </tr>
              ))}
              <tr className="border-t border-line">
                <td className="p-3" colSpan={6}>
                  <div className="flex gap-2 max-w-md">
                    <select id="nb-add" className="field" value={pick} onChange={(e) => add(e.target.value)}>
                      <option value="">{tx("+ Add an item…")}</option>
                      {state.items.map((it) => <option key={it.id} value={it.id}>{it.name} · {money(it.rate)}</option>)}
                    </select>
                  </div>
                  {!lines.length && <p className="text-mute text-sm mt-2 flex items-center gap-1"><Plus size={14} />{tx("Add items from your list to start.")}</p>}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-4 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="tnum text-sm text-mute">
          {tx("Taxable")} {money(t.taxable)} · {t.interstate ? `IGST ${money(t.igst)}` : `CGST ${money(t.cgst)} · SGST ${money(t.sgst)}`} · {tx("Round off")} {money(t.roundOff)}
          <p className="text-2xl font-bold text-ink">{money(t.total)}</p>
        </div>
        <div className="flex items-center gap-3">
          {err && <p className="text-bad text-sm" role="alert">{err}</p>}
          <Button onClick={() => {
            if (!partyId) return setErr("Choose a customer.");
            if (!lines.length || lines.some((l) => l.qty <= 0)) return setErr("Add at least one item with a quantity.");
            if (type === "invoice") return setAsking(true);
            const id = createBill({ type, partyId, date, lines });
            router.push(`/app/bills/${id}?new=1`);
          }}>{tx(type === "estimate" ? "Save estimate" : "Save tax invoice")}</Button>
        </div>
      </Card>
      {asking && <InvoicePayModal open total={t.total} partyName={party?.name} onClose={() => setAsking(false)} onConfirm={(paid) => {
        const id = createBill({ type, partyId, date, lines, paid });
        router.push(`/app/bills/${id}?new=1`);
      }} />}
    </div>
  );
}
