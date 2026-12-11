"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Pencil, Plus, Search, Users } from "lucide-react";
import { Button, Card, Empty, Field, Modal, PageHeader, Pill, Toast, cls } from "@/components/ui";
import { STATES, billTotals, money, validateGstin } from "@/lib/gst";
import { uid, useStore } from "@/lib/store";
import { GstinFetch } from "@/components/GstinFetch";
import type { Party } from "@/lib/types";

export default function PartiesPage() {
  return <Suspense><Parties /></Suspense>;
}

function Parties() {
  const { state, upsertParty } = useStore();
  const [q, setQ] = useState(useSearchParams().get("q") ?? "");
  const [type, setType] = useState<"all" | "customer" | "supplier">("all");
  const [edit, setEdit] = useState<Party | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.parties
      .filter((p) => (type === "all" || p.type === type) && (!s || p.name.toLowerCase().includes(s) || (p.gstin ?? "").toLowerCase().includes(s) || (p.phone ?? "").includes(s)))
      .map((p) => {
        const bills = state.bills.filter((b) => b.partyId === p.id && b.status === "final");
        const total = bills.filter((b) => b.type === "invoice").reduce((a, b) => a + billTotals(b, state.business, state.parties).total, 0);
        return { p, bills, total };
      });
  }, [state, q, type]);

  return (
    <div>
      <PageHeader title="Customers and suppliers" sub="Created automatically while billing. GSTIN sets CGST + SGST or IGST."
        actions={<Button onClick={() => setEdit({ id: uid("p"), name: "", type: "customer", state: state.business.state, stateCode: state.business.stateCode })}><Plus size={16} />Add party</Button>} />
      <Card>
        <div className="p-4 flex flex-wrap gap-3 border-b border-line">
          <div className="flex rounded-[10px] border border-line overflow-hidden text-sm font-semibold">
            {(["all", "customer", "supplier"] as const).map((v) => <button key={v} onClick={() => setType(v)} className={cls("px-4 h-10 capitalize", type === v ? "bg-navy text-white" : "hover:bg-soft")}>{v === "all" ? "All" : v + "s"}</button>)}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input id="parties-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, GSTIN or phone" className="field pl-9" />
          </div>
        </div>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map(({ p, bills, total }) => (
              <li key={p.id} className="p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="size-11 rounded-xl bg-teal-50 text-teal-dark font-bold grid place-items-center shrink-0">{p.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                  <button onClick={() => setOpen(open === p.id ? null : p.id)} className="flex-1 min-w-[200px] text-left">
                    <p className="font-semibold">{p.name} <Pill tone={p.type === "customer" ? "teal" : "gray"}>{p.type}</Pill></p>
                    <p className="text-xs text-mute mt-0.5">{p.gstin ? `GSTIN ${p.gstin}` : "No GSTIN (B2C)"} · {p.state}{p.phone ? ` · ${p.phone}` : ""}</p>
                  </button>
                  <div className="text-right tnum">
                    <p className="font-semibold whitespace-nowrap">{money(total)}</p>
                    <p className="text-xs text-mute">{bills.length} bills</p>
                  </div>
                  <button onClick={() => setEdit(p)} className="size-10 grid place-items-center rounded-lg text-mute hover:text-ink hover:bg-soft" aria-label={`Edit ${p.name}`}><Pencil size={16} /></button>
                </div>
                {open === p.id && (
                  <div className="mt-3 ml-0 sm:ml-15 rounded-xl bg-soft p-3 text-sm">
                    {bills.length ? bills.slice(0, 8).map((b) => (
                      <Link key={b.id} href={`/app/bills/${b.id}`} className="flex justify-between gap-3 py-1.5 hover:underline tnum">
                        <span>{b.number} · {b.date}</span><span className="font-semibold">{money(billTotals(b, state.business, state.parties).total)}</span>
                      </Link>
                    )) : <p className="text-mute">No bills yet.</p>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <Empty icon={<Users />} title="No parties found" />}
      </Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit && state.parties.some((p) => p.id === edit.id) ? "Edit party" : "Add party"}>
        {edit && <PartyForm key={edit.id} party={edit} onSave={(p) => { upsertParty(p); setEdit(null); setToast("Party saved"); }} />}
      </Modal>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function PartyForm({ party, onSave }: { party: Party; onSave(p: Party): void }) {
  const [f, setF] = useState(party);
  const [err, setErr] = useState("");
  const g = validateGstin(f.gstin ?? "");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!f.name.trim()) return setErr("Name is needed.");
      if (!g.ok) return setErr(g.message);
      const code = g.stateCode ?? f.stateCode;
      onSave({ ...f, name: f.name.trim(), gstin: f.gstin?.trim().toUpperCase() || undefined, stateCode: code, state: STATES[code] ?? f.state });
    }}>
      <Field label="Name"><input id="pt-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label="Type">
        <select id="pt-type" className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Party["type"] })}><option value="customer">Customer</option><option value="supplier">Supplier</option></select>
      </Field>
      <Field label="GSTIN (optional)" hint={<span className={g.ok ? "text-ok" : "text-bad"}>{g.message}</span>}>
        <input id="pt-gstin" className="field uppercase tracking-wide" maxLength={15} value={f.gstin ?? ""} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} />
      </Field>
      {g.stateCode && <GstinFetch gstin={f.gstin ?? ""} onResult={(i) => setF({ ...f, name: f.name || i.tradeName || i.legalName, legalName: i.legalName, gstStatus: i.status, address: f.address || i.address, stateCode: i.stateCode, state: i.state })} />}
      <Field label="State" hint="Filled from the GSTIN when there is one.">
        <select id="pt-state" className="field" disabled={!!g.stateCode} value={g.stateCode ?? f.stateCode} onChange={(e) => setF({ ...f, stateCode: e.target.value, state: STATES[e.target.value] })}>
          {Object.entries(STATES).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone"><input id="pt-phone" className="field" inputMode="tel" value={f.phone ?? ""} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Address"><input id="pt-addr" className="field" value={f.address ?? ""} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      </div>
      {err && <p className="text-bad text-sm" role="alert">{err}</p>}
      <Button className="w-full">Save party</Button>
    </form>
  );
}
