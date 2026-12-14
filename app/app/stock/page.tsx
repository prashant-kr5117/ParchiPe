"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { AlertTriangle, Boxes, History, LoaderCircle, PackageCheck, PackagePlus, Plus, ScanLine, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button, Card, Chips, Empty, Field, Modal, PageHeader, Pill, Stat, Toast, cls } from "@/components/ui";
import { compressImage } from "@/lib/export";
import { money, money0 } from "@/lib/gst";
import { matchLine } from "@/lib/match";
import { ocrRead } from "@/lib/ocr";
import { guessParty, useStore, type ReadResult } from "@/lib/store";
import { todayISO } from "@/lib/seed";
import { tx } from "@/lib/tx";
import type { Item, StockKind } from "@/lib/types";
import { usePlan } from "@/lib/zoho-client";

const KIND: Record<StockKind, { label: string; tone: "ok" | "teal" | "warn" | "gray" }> = {
  purchase: { label: "Stock in", tone: "ok" },
  sale: { label: "Sold", tone: "teal" },
  cancel: { label: "Bill cancelled", tone: "warn" },
  adjust: { label: "Correction", tone: "gray" },
};

const REASONS = ["Counted the shelf", "Damaged", "Expired", "Returned to supplier", "Other"];

const isLow = (i: Item) => i.stock !== undefined && i.stock > 0 && i.stock <= (i.lowStock ?? 0);
const isOut = (i: Item) => i.stock !== undefined && i.stock <= 0;
const dmy = (d: string) => d.split("-").reverse().join("/");

export default function StockPage() {
  return <Suspense><Stock /></Suspense>;
}

type View = "list" | "history";
type Filter = "tracked" | "low" | "out" | "untracked";

function Stock() {
  const { state } = useStore();
  const params = useSearchParams();
  const [view, setView] = useState<View>(params.get("view") === "history" ? "history" : "list");
  const [filter, setFilter] = useState<Filter>(params.get("filter") === "low" ? "low" : "tracked");
  const [itemFilter, setItemFilter] = useState<string | null>(null);
  const [inOpen, setInOpen] = useState(params.get("in") === "1");
  const [adjust, setAdjust] = useState<Item | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const items = state.items;
  const moves = state.stockMoves ?? [];
  const tracked = items.filter((i) => i.stock !== undefined);
  const value = tracked.reduce((a, i) => a + Math.max(0, i.stock ?? 0) * (i.cost ?? i.rate), 0);
  const noCost = tracked.filter((i) => !i.cost && (i.stock ?? 0) > 0).length;
  const low = items.filter(isLow);
  const out = items.filter(isOut);

  const list = useMemo(() => {
    const pick = filter === "low" ? low : filter === "out" ? out : filter === "untracked" ? items.filter((i) => i.stock === undefined) : tracked;
    return [...pick].sort((a, b) => a.name.localeCompare(b.name));
  }, [filter, items, low, out, tracked]);

  const lastMove = useMemo(() => {
    const m = new Map<string, string>();
    moves.forEach((x) => { if (!m.has(x.itemId)) m.set(x.itemId, x.date); });
    return m;
  }, [moves]);

  const shownMoves = itemFilter ? moves.filter((m) => m.itemId === itemFilter) : moves;
  const itemName = (id: string) => items.find((i) => i.id === id)?.name ?? tx("Deleted item");
  const partyName = (id?: string) => (id ? state.parties.find((p) => p.id === id)?.name : undefined);

  return (
    <>
      <PageHeader
        title={tx("Stock")}
        sub={tx("What you have, what came in and what went out. Tax invoices take stock out on their own.")}
        actions={<>
          <Button variant="secondary" onClick={() => { setItemFilter(null); setView(view === "list" ? "history" : "list"); }}>
            {view === "list" ? <><History size={16} />{tx("History")}</> : <><Boxes size={16} />{tx("Stock list")}</>}
          </Button>
          <Button onClick={() => setInOpen(true)}><PackagePlus size={16} />{tx("Stock in")}</Button>
        </>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label={tx("Stock value")} value={money0(value)} sub={noCost ? tx("{n} items use the selling rate: add a purchase rate", { n: noCost }) : tx("At purchase rate")} tone="navy" icon={<Boxes size={16} />} />
        <Stat label={tx("Items tracked")} value={`${tracked.length} / ${items.length}`} sub={tx("Stock is counted for these")} tone="teal" icon={<PackageCheck size={16} />} />
        <Stat label={tx("Low stock")} value={String(low.length)} sub={tx("At or below the warning level")} tone="warn" icon={<AlertTriangle size={16} />} />
        <Stat label={tx("Out of stock")} value={String(out.length)} sub={tx("Nothing left to sell")} tone="bad" icon={<AlertTriangle size={16} />} />
      </div>

      {view === "list" ? (
        <Card className="mt-4 overflow-hidden">
          <div className="p-4 flex flex-wrap items-center gap-3 border-b border-line">
            <Chips<Filter> value={filter} onChange={setFilter} options={[
              { v: "tracked", label: `${tx("All tracked")} ${tracked.length}` },
              { v: "low", label: `${tx("Low stock")} ${low.length}` },
              { v: "out", label: `${tx("Out of stock")} ${out.length}` },
              { v: "untracked", label: `${tx("Not tracked")} ${items.length - tracked.length}` },
            ]} />
          </div>
          {!list.length ? (
            <Empty icon={<Boxes size={22} />} title={filter === "tracked" ? tx("No stock counted yet") : tx("Nothing here")}
              sub={filter === "tracked" ? tx("Record goods you receive with Stock in, or type the stock in hand for an item. Bills then take it out on their own.") : undefined}
              action={filter === "tracked" ? <Button onClick={() => setInOpen(true)}><PackagePlus size={16} />{tx("Stock in")}</Button> : undefined} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-soft text-mute text-xs"><tr>
                  <th className="text-left p-3 font-semibold">{tx("Item")}</th>
                  <th className="text-right p-3 font-semibold">{tx("In hand")}</th>
                  <th className="text-right p-3 font-semibold hidden sm:table-cell">{tx("Warn at")}</th>
                  <th className="text-right p-3 font-semibold hidden md:table-cell">{tx("Purchase rate")}</th>
                  <th className="text-right p-3 font-semibold hidden md:table-cell">{tx("Value")}</th>
                  <th className="text-left p-3 font-semibold hidden lg:table-cell">{tx("Last change")}</th>
                  <th className="p-3" />
                </tr></thead>
                <tbody>
                  {list.map((i) => (
                    <tr key={i.id} className="border-t border-line">
                      <td className="p-3">
                        <button className="font-semibold text-left hover:underline" onClick={() => { setItemFilter(i.id); setView("history"); }}>{i.name}</button>
                        <p className="text-xs text-mute">{i.sku}</p>
                      </td>
                      <td className={cls("p-3 text-right font-bold tnum whitespace-nowrap", isOut(i) ? "text-bad" : isLow(i) ? "text-warn" : "")}>
                        {i.stock === undefined ? "—" : `${i.stock} ${i.unit}`}
                      </td>
                      <td className="p-3 text-right tnum hidden sm:table-cell text-mute">{i.lowStock ?? 0}</td>
                      <td className="p-3 text-right tnum hidden md:table-cell">{i.cost ? money(i.cost) : <span className="text-mute">—</span>}</td>
                      <td className="p-3 text-right tnum hidden md:table-cell">{i.stock !== undefined ? money0(Math.max(0, i.stock) * (i.cost ?? i.rate)) : "—"}</td>
                      <td className="p-3 hidden lg:table-cell text-mute">{lastMove.get(i.id) ? dmy(lastMove.get(i.id)!) : "—"}</td>
                      <td className="p-3 text-right">
                        <button onClick={() => setAdjust(i)} className="h-9 px-3 rounded-lg border border-line text-sm font-semibold hover:bg-soft inline-flex items-center gap-1.5 whitespace-nowrap">
                          <SlidersHorizontal size={14} />{i.stock === undefined ? tx("Start counting") : tx("Correct")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card className="mt-4 overflow-hidden">
          <div className="p-4 flex flex-wrap items-center gap-3 border-b border-line">
            <p className="font-bold">{itemFilter ? tx("History of {name}", { name: itemName(itemFilter) }) : tx("All stock changes")}</p>
            {itemFilter && <button className="text-sm font-semibold text-teal hover:underline" onClick={() => setItemFilter(null)}>{tx("Show all items")}</button>}
          </div>
          {!shownMoves.length ? (
            <Empty icon={<History size={22} />} title={tx("No stock changes yet")} sub={tx("Stock in, sales on tax invoices, cancelled bills and corrections show up here.")} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-soft text-mute text-xs"><tr>
                  <th className="text-left p-3 font-semibold">{tx("Date")}</th>
                  <th className="text-left p-3 font-semibold">{tx("Item")}</th>
                  <th className="text-right p-3 font-semibold">{tx("Change")}</th>
                  <th className="text-left p-3 font-semibold">{tx("What")}</th>
                  <th className="text-left p-3 font-semibold hidden md:table-cell">{tx("Details")}</th>
                </tr></thead>
                <tbody>
                  {shownMoves.slice(0, 300).map((m) => (
                    <tr key={m.id} className="border-t border-line">
                      <td className="p-3 whitespace-nowrap text-mute">{dmy(m.date)}</td>
                      <td className="p-3">{itemName(m.itemId)}</td>
                      <td className={cls("p-3 text-right font-bold tnum", m.qty > 0 ? "text-ok" : "text-bad")}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                      <td className="p-3"><Pill tone={KIND[m.kind].tone}>{tx(KIND[m.kind].label)}</Pill></td>
                      <td className="p-3 hidden md:table-cell text-mute">
                        {[m.ref, partyName(m.partyId), m.cost ? `@ ${money(m.cost)}` : "", m.note ? tx(m.note) : ""].filter(Boolean).join(" · ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <StockInModal open={inOpen} onClose={() => setInOpen(false)} onDone={(n) => { setInOpen(false); setToast(tx("Stock added for {n} items", { n })); }} />
      {adjust && <AdjustModal item={adjust} onClose={() => setAdjust(null)} onDone={() => { setAdjust(null); setToast(tx("Stock updated")); }} />}
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}

/* ---------- Stock in: type the lines, or scan the supplier's bill ---------- */

interface InLine { key: string; itemId: string; qty: string; cost: string; raw?: string }
const blank = (): InLine => ({ key: Math.random().toString(36).slice(2), itemId: "", qty: "", cost: "" });

function StockInModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (n: number) => void }) {
  const { state, stockIn } = useStore();
  const { has } = usePlan();
  const suppliers = state.parties.filter((p) => p.type === "supplier");
  const items = useMemo(() => [...state.items].sort((a, b) => a.name.localeCompare(b.name)), [state.items]);
  const [partyId, setPartyId] = useState("");
  const [ref, setRef] = useState("");
  const [date, setDate] = useState(todayISO());
  const [lines, setLines] = useState<InLine[]>([blank()]);
  const [err, setErr] = useState("");
  const [reading, setReading] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (key: string, patch: Partial<InLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pickItem = (key: string, itemId: string) => {
    const it = state.items.find((i) => i.id === itemId);
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, itemId, cost: l.cost || (it?.cost ? String(it.cost) : "") } : l)));
  };

  /** Free reader on this phone first; the online reader only when the phone is unsure. */
  async function read(image: string): Promise<ReadResult | null> {
    setReading(tx("Reading on this phone (free)…"));
    const local = await ocrRead(image, (p, label) => {
      if (label.startsWith("loading")) setReading(tx("Getting the Hindi + English reader ready (first time only)…"));
      else if (label.startsWith("recognizing")) setReading(`${tx("Reading on this phone (free)…")} ${Math.round(p * 100)}%`);
    }).catch(() => null);
    if (local?.lines.length && !local.unsure) return local;
    if (has("aiReader")) {
      const cfg = await fetch("/api/scan").then((r) => r.json()).catch(() => null) as { configured?: boolean } | null;
      if (cfg?.configured) {
        setReading(tx("Reading with AI…"));
        const ai = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image }) })
          .then((r) => (r.ok ? (r.json() as Promise<ReadResult>) : null)).catch(() => null);
        if (ai?.lines.length) return ai;
      }
    }
    return local;
  }

  async function scan(file: File) {
    setErr("");
    try {
      const image = await compressImage(file);
      const r = await read(image);
      setReading("");
      if (!r?.lines.length) return setErr(tx("Could not read any lines. Try a clearer photo, or type the lines."));
      const found: InLine[] = r.lines.map((l) => {
        const m = matchLine(l.raw, l.unit, l.rate, state.items);
        const itemId = m.status === "unmatched" ? "" : (m.itemId ?? "");
        return { key: Math.random().toString(36).slice(2), itemId, qty: String(l.qty || ""), cost: l.rate ? String(l.rate) : "", raw: l.raw };
      });
      setLines((ls) => [...ls.filter((l) => l.itemId || l.qty), ...found]);
      const hint = guessParty(r.party, suppliers);
      if (hint && !partyId) setPartyId(hint);
    } catch (e) {
      setReading("");
      setErr((e as Error).message || tx("Could not read this photo."));
    }
  }

  function save() {
    setErr("");
    const ready = lines.filter((l) => l.itemId && Number(l.qty) > 0);
    if (!ready.length) return setErr(tx("Pick an item and a quantity on at least one line."));
    const unpicked = lines.filter((l) => !l.itemId && (l.qty || l.raw)).length;
    if (unpicked && !window.confirm(tx("{n} lines have no item picked and will be skipped. Continue?", { n: unpicked }))) return;
    const n = stockIn({ date, partyId: partyId || undefined, ref: ref.trim() || undefined, lines: ready.map((l) => ({ itemId: l.itemId, qty: Number(l.qty), cost: Number(l.cost) || undefined })) });
    setLines([blank()]); setRef(""); setPartyId("");
    onDone(n);
  }

  const total = lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.cost) || 0), 0);

  return (
    <Modal open={open} onClose={onClose} title={tx("Stock in")} wide>
      <p className="text-sm text-mute -mt-1 mb-4">{tx("Goods received from a supplier. Scan their bill or type the lines.")}</p>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label={tx("Supplier")}>
          <select className="field" value={partyId} onChange={(e) => setPartyId(e.target.value)}>
            <option value="">{tx("No supplier")}</option>
            {suppliers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label={tx("Supplier bill no.")}><input className="field" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="INV-1042" /></Field>
        <Field label={tx("Date")}><input type="date" className="field" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-line p-3 flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={!!reading} onClick={() => fileRef.current?.click()}>
          {reading ? <LoaderCircle size={16} className="animate-spin" /> : <ScanLine size={16} />}{tx("Scan supplier bill")}
        </Button>
        <span className="text-sm text-mute flex-1 min-w-[12rem]">{reading || tx("Lines are read from the photo and matched to your items. Check them before saving.")}</span>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) scan(f); }} />
      </div>

      <div className="mt-4 space-y-2">
        <div className="hidden sm:grid grid-cols-[1fr_6rem_7rem_2.5rem] gap-2 text-xs font-semibold text-mute px-1">
          <span>{tx("Item")}</span><span>{tx("Qty")}</span><span>{tx("Purchase rate")}</span><span />
        </div>
        {lines.map((l) => (
          <div key={l.key} className="grid grid-cols-[1fr_5rem_6rem_2.5rem] sm:grid-cols-[1fr_6rem_7rem_2.5rem] gap-2 items-start">
            <div>
              <select className={cls("field", !l.itemId && l.raw && "border-warn")} value={l.itemId} onChange={(e) => pickItem(l.key, e.target.value)} aria-label={tx("Item")}>
                <option value="">{tx("Pick an item")}</option>
                {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
              {l.raw && <p className="text-xs text-mute mt-1 px-1">{tx("On the bill:")} {l.raw}</p>}
            </div>
            <input className="field tnum" inputMode="decimal" value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value.replace(/[^\d.]/g, "") })} placeholder="0" aria-label={tx("Qty")} />
            <input className="field tnum" inputMode="decimal" value={l.cost} onChange={(e) => set(l.key, { cost: e.target.value.replace(/[^\d.]/g, "") })} placeholder="₹" aria-label={tx("Purchase rate")} />
            <button type="button" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [blank()]))} className="size-10 grid place-items-center rounded-lg text-mute hover:text-bad hover:bg-soft" aria-label={tx("Remove line")}><Trash2 size={16} /></button>
          </div>
        ))}
        <button type="button" onClick={() => setLines((ls) => [...ls, blank()])} className="text-sm font-semibold text-teal inline-flex items-center gap-1 hover:underline"><Plus size={15} />{tx("Add line")}</button>
      </div>

      {err && <p className="text-bad text-sm mt-3" role="alert">{err}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3 justify-end">
        {total > 0 && <span className="text-sm text-mute mr-auto">{tx("Purchase value")}: <b className="text-ink tnum">{money(total)}</b></span>}
        <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
        <Button onClick={save} disabled={!!reading}><PackagePlus size={16} />{tx("Add to stock")}</Button>
      </div>
    </Modal>
  );
}

/* ---------- Correct the stock of one item ---------- */

function AdjustModal({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const { adjustStock, upsertItem } = useStore();
  const [counted, setCounted] = useState(item.stock !== undefined ? String(item.stock) : "");
  const [warn, setWarn] = useState(String(item.lowStock ?? ""));
  const [reason, setReason] = useState(item.stock === undefined ? "Counted the shelf" : REASONS[0]);
  const [err, setErr] = useState("");
  const n = Number(counted);
  const diff = counted.trim() === "" ? 0 : n - (item.stock ?? 0);

  return (
    <Modal open onClose={onClose} title={item.stock === undefined ? tx("Start counting stock") : tx("Correct stock")}>
      <p className="font-semibold">{item.name}</p>
      <p className="text-sm text-mute">{tx("Now in the app:")} {item.stock === undefined ? tx("not tracked") : `${item.stock} ${item.unit}`}</p>
      <div className="grid grid-cols-2 gap-3 mt-4">
        <Field label={tx("Stock in hand")}><input className="field tnum" inputMode="decimal" autoFocus value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^\d.-]/g, ""))} /></Field>
        <Field label={tx("Warn at")} hint={tx("Shows as low stock at or below this")}><input className="field tnum" inputMode="numeric" value={warn} onChange={(e) => setWarn(e.target.value.replace(/\D/g, ""))} /></Field>
      </div>
      {item.stock !== undefined && (
        <div className="mt-3">
          <p className="label">{tx("Reason")}</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => <button key={r} type="button" className="chip" data-on={reason === r} onClick={() => setReason(r)}>{tx(r)}</button>)}
          </div>
        </div>
      )}
      {diff !== 0 && Number.isFinite(diff) && <p className={cls("text-sm font-semibold mt-3", diff > 0 ? "text-ok" : "text-bad")}>{diff > 0 ? `+${diff}` : diff} {item.unit}</p>}
      {err && <p className="text-bad text-sm mt-2" role="alert">{err}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>{tx("Cancel")}</Button>
        <Button onClick={() => {
          if (counted.trim() === "" || !Number.isFinite(n)) return setErr(tx("Type the stock in hand."));
          const lowStock = warn === "" ? undefined : Number(warn);
          if (lowStock !== item.lowStock) upsertItem({ ...item, lowStock });
          adjustStock(item.id, n, item.stock === undefined ? "Opening stock" : reason);
          onDone();
        }}>{tx("Save")}</Button>
      </div>
    </Modal>
  );
}
