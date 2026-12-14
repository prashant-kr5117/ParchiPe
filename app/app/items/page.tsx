"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useRef, useState } from "react";
import { Download, Package, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { Button, Card, Chips, Empty, Field, Modal, PageHeader, Pill, Toast, cls } from "@/components/ui";
import { ITEM_HEAD, download, itemsCSV, parseCSV } from "@/lib/export";
import { money } from "@/lib/gst";
import { uid, useStore } from "@/lib/store";
import type { Item, Unit } from "@/lib/types";
import { tx } from "@/lib/tx";

const UNITS: Unit[] = ["PCS", "BOX", "KG", "BAG", "LTR", "PKT", "DOZ", "TON", "MTR", "FT", "SET", "ROLL"];

export default function ItemsPage() {
  return <Suspense><Items /></Suspense>;
}

function Items() {
  const { state, upsertItem, deleteItem, importItems } = useStore();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [filter, setFilter] = useState<string>(params.get("filter") === "low" ? "low" : "all");
  const brands = useMemo(() => [...new Set(state.items.map((i) => i.brand).filter(Boolean) as string[])].sort(), [state.items]);
  const lowCount = state.items.filter((i) => i.stock !== undefined && i.stock <= (i.lowStock ?? 0)).length;
  const [edit, setEdit] = useState<Item | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.items.filter((i) => filter === "all" || (filter === "low" ? i.stock !== undefined && i.stock <= (i.lowStock ?? 0) : filter === "learned" ? i.aliases.length > 0 : i.brand === filter)).filter((i) => !s || (i.brand ?? "").toLowerCase().includes(s) || i.name.toLowerCase().includes(s) || i.sku.toLowerCase().includes(s) || (i.nameHi ?? "").includes(q.trim()) || i.hsn.includes(s) || i.aliases.some((a) => a.toLowerCase().includes(s)));
  }, [state.items, q, filter]);

  async function onImport(f?: File) {
    if (!f) return;
    const text = await f.text();
    const [head, ...body] = parseCSV(text);
    const idx = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
    const col = { name: idx("Name"), hi: idx("Hindi name"), sku: idx("SKU"), bar: idx("Barcode"), hsn: idx("HSN"), unit: idx("Unit"), rate: idx("Rate"), gst: idx("GST %"), brand: idx("Brand"), stock: idx("Stock"), alias: idx("Aliases"), cost: idx("Purchase rate"), low: idx("Warn at") };
    if (col.name < 0 || col.sku < 0 || col.rate < 0) { setToast("CSV needs at least Name, SKU and Rate columns"); return; }
    const list: Item[] = body.filter((r) => r[col.name]?.trim() && r[col.sku]?.trim()).map((r) => ({
      id: uid("it"), name: r[col.name].trim(), nameHi: col.hi >= 0 ? r[col.hi] : undefined, sku: r[col.sku].trim(), barcode: col.bar >= 0 ? r[col.bar] : undefined,
      hsn: col.hsn >= 0 ? r[col.hsn] : "", unit: (UNITS.includes(r[col.unit] as Unit) ? r[col.unit] : "PCS") as Unit,
      rate: Number(r[col.rate]) || 0, gst: col.gst >= 0 ? Number(r[col.gst]) || 0 : 5,
      aliases: col.alias >= 0 ? (r[col.alias] ?? "").split("|").map((a) => a.trim()).filter(Boolean) : [],
      brand: col.brand >= 0 ? r[col.brand]?.trim() || undefined : undefined,
      stock: col.stock >= 0 && r[col.stock]?.trim() ? Number(r[col.stock]) : undefined,
      cost: col.cost >= 0 && r[col.cost]?.trim() ? Number(r[col.cost]) || undefined : undefined,
      lowStock: col.low >= 0 && r[col.low]?.trim() ? Number(r[col.low]) : undefined,
    }));
    const n = importItems(list);
    setToast(`${n} items imported or updated`);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div>
      <PageHeader title={tx("Items")} sub={tx("{n} items · {b} brands. When you fix a match while checking a parchi, the written name is remembered here.", { n: state.items.length, b: brands.length })}
        actions={<>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={16} />{tx("Import Excel (CSV)")}</Button>
          <Button variant="secondary" onClick={() => download("parchipe-items.csv", itemsCSV(state.items), "text/csv")}><Download size={16} />{tx("Export")}</Button>
          <Button onClick={() => setEdit({ id: uid("it"), name: "", sku: "", hsn: "", unit: "PCS", rate: 0, gst: 5, aliases: [] })}><Plus size={16} />{tx("Add item")}</Button>
        </>} />
      <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => onImport(e.target.files?.[0])} />
      <Card>
        <div className="p-4 border-b border-line flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input id="items-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search name, Hindi name, SKU, HSN")} className="field pl-9" />
          </div>
          <p className="text-xs text-mute">{tx("Import columns:")} {ITEM_HEAD.join(", ")}</p>
        </div>
        <div className="px-4 pt-3 pb-1">
          <Chips value={filter} onChange={setFilter} options={[
            { v: "all", label: "All" },
            { v: "low", label: `${tx("Low stock")} ${lowCount}` },
            { v: "learned", label: "With remembered names" },
            ...brands.map((b) => ({ v: b, label: b })),
          ]} />
        </div>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tnum min-w-[760px]">
              <thead className="text-mute text-xs bg-soft"><tr>
                <th className="text-left p-3 font-semibold">{tx("Item")}</th><th className="text-left p-3 font-semibold">{tx("SKU")}</th><th className="text-right p-3 font-semibold">{tx("Stock")}</th><th className="text-left p-3 font-semibold">{tx("HSN")}</th>
                <th className="text-left p-3 font-semibold">{tx("Unit")}</th><th className="text-right p-3 font-semibold">{tx("Rate")}</th><th className="text-right p-3 font-semibold">{tx("GST")}</th>
                <th className="text-left p-3 font-semibold">{tx("Names customers write")}</th><th className="w-24" /></tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="border-t border-line hover:bg-soft align-top">
                    <td className="p-3"><p className="font-semibold">{i.name}</p>{i.nameHi && <p className="text-mute">{i.nameHi}</p>}{i.brand && <Pill tone="gray">{i.brand}</Pill>}</td>
                    <td className="p-3 whitespace-nowrap">{i.sku}</td>
                    <td className={cls("p-3 text-right whitespace-nowrap font-semibold", i.stock !== undefined && i.stock <= (i.lowStock ?? 0) && "text-bad")}>{i.stock ?? "—"}{i.stock !== undefined && i.stock <= (i.lowStock ?? 0) && <p className="text-[11px] font-medium">{tx("low")}</p>}</td>
                    <td className="p-3">{i.hsn}</td>
                    <td className="p-3">{i.unit}</td>
                    <td className="p-3 text-right whitespace-nowrap">{money(i.rate)}</td>
                    <td className="p-3 text-right">{i.gst}%</td>
                    <td className="p-3">{i.aliases.length ? <div className="flex flex-wrap gap-1">{i.aliases.map((a) => <span key={a} className="font-hand text-[15px] bg-paper border border-line rounded-md px-1.5">{a}</span>)}</div> : <span className="text-mute">—</span>}</td>
                    <td className="p-2 whitespace-nowrap text-right">
                      <button onClick={() => setEdit(i)} className="size-9 inline-grid place-items-center rounded-lg text-mute hover:text-ink hover:bg-white" aria-label={`${tx("Edit")} ${i.name}`}><Pencil size={16} /></button>
                      <button onClick={() => { if (window.confirm(tx("Delete {name}?", { name: i.name }))) deleteItem(i.id); }} className="size-9 inline-grid place-items-center rounded-lg text-mute hover:text-bad hover:bg-white" aria-label={`Delete ${i.name}`}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty icon={<Package />} title={tx("No items found")} sub={tx("Add an item or import your list from Excel.")} />}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit && state.items.some((i) => i.id === edit.id) ? "Edit item" : "Add item"}>
        {edit && <ItemForm key={edit.id} item={edit} onSave={(it) => { upsertItem(it); setEdit(null); setToast("Item saved"); }} />}
      </Modal>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function ItemForm({ item, onSave }: { item: Item; onSave(i: Item): void }) {
  const [f, setF] = useState(item);
  const [err, setErr] = useState("");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!f.name.trim() || !f.sku.trim()) return setErr("Name and SKU are needed.");
      if (f.hsn && !/^\d{4,8}$/.test(f.hsn)) return setErr("HSN should be 4 to 8 digits.");
      onSave({ ...f, name: f.name.trim(), sku: f.sku.trim().toUpperCase() });
    }}>
      <Field label={tx("Item name (English)")}><input id="it-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label={tx("Hindi name")}><input id="it-hi" className="field" value={f.nameHi ?? ""} onChange={(e) => setF({ ...f, nameHi: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={tx("Brand")}><input id="it-brand" className="field" value={f.brand ?? ""} onChange={(e) => setF({ ...f, brand: e.target.value || undefined })} /></Field>
        <Field label={tx("Stock in hand")} hint={tx("Leave empty to not track")}><input id="it-stock" className="field" inputMode="numeric" value={f.stock ?? ""} onChange={(e) => setF({ ...f, stock: e.target.value === "" ? undefined : Number(e.target.value.replace(/[^\d-]/g, "")) })} /></Field>
        <Field label={tx("SKU / model code")}><input id="it-sku" className="field" value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} /></Field>
        <Field label={tx("Barcode")}><input id="it-bar" className="field" inputMode="numeric" value={f.barcode ?? ""} onChange={(e) => setF({ ...f, barcode: e.target.value })} /></Field>
        <Field label={tx("HSN")}><input id="it-hsn" className="field" inputMode="numeric" value={f.hsn} onChange={(e) => setF({ ...f, hsn: e.target.value })} /></Field>
        <Field label={tx("Unit")}><select id="it-unit" className="field" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as Unit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
        <Field label={tx("Rate ₹ (before GST)")}><input id="it-rate" type="number" step="any" className="field" value={f.rate} onChange={(e) => setF({ ...f, rate: Number(e.target.value) })} /></Field>
        <Field label={tx("Purchase rate ₹")} hint={tx("What you pay the supplier")}><input id="it-cost" type="number" step="any" className="field" value={f.cost ?? ""} onChange={(e) => setF({ ...f, cost: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
        <Field label={tx("Warn at")} hint={tx("Shows as low stock at or below this")}><input id="it-low" className="field" inputMode="numeric" value={f.lowStock ?? ""} onChange={(e) => setF({ ...f, lowStock: e.target.value === "" ? undefined : Number(e.target.value.replace(/\D/g, "")) })} /></Field>
        <Field label={tx("GST %")} hint={tx("Check current rates")}><select id="it-gst" className="field" value={f.gst} onChange={(e) => setF({ ...f, gst: Number(e.target.value) })}>{[0, 5, 18, 40].map((g) => <option key={g} value={g}>{g}%</option>)}</select></Field>
      </div>
      <AliasAdder onAdd={(a) => !f.aliases.includes(a) && setF({ ...f, aliases: [...f.aliases, a] })} />
      {f.aliases.length > 0 && (
        <div>
          <span className="label">Names customers write (matched to this item)</span>
          <div className="flex flex-wrap gap-1.5">
            {f.aliases.map((a) => (
              <span key={a} className="inline-flex items-center gap-1 font-hand text-[15px] bg-paper border border-line rounded-md pl-2 pr-1">
                {a}<button type="button" onClick={() => setF({ ...f, aliases: f.aliases.filter((x) => x !== a) })} className="text-mute hover:text-bad" aria-label={`Remove ${a}`}><X size={14} /></button>
              </span>
            ))}
          </div>
        </div>
      )}
      {err && <p className="text-bad text-sm" role="alert">{err}</p>}
      <Button className="w-full">{tx("Save item")}</Button>
    </form>
  );
}

function AliasAdder({ onAdd }: { onAdd(a: string): void }) {
  const [v, setV] = useState("");
  return (
    <Field label={tx("Other names for this item")} hint={tx("How customers or staff write it, e.g. पिलर कॉक, piller cock. Used to match parchi lines.")}>
      <div className="flex gap-2">
        <input id="it-alias" className="field" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(""); } } }} />
        <Button type="button" variant="secondary" onClick={() => { if (v.trim()) { onAdd(v.trim()); setV(""); } }}>{tx("Add")}</Button>
      </div>
    </Field>
  );
}
