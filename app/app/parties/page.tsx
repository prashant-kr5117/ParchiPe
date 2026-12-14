"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ChevronRight, Plus, Search, Users } from "lucide-react";
import { Avatar, Button, Card, Chips, Empty, Field, Modal, PageHeader, Pill, Toast, cls } from "@/components/ui";
import { STATES, money0, validateGstin } from "@/lib/gst";
import { KIND_LABEL } from "@/lib/labels";
import { LANGS } from "@/lib/i18n";
import { ledgers } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { uid, useStore } from "@/lib/store";
import { GstinFetch } from "@/components/GstinFetch";
import type { Party, PartyKind } from "@/lib/types";
import { tx } from "@/lib/tx";

export default function PartiesPage() {
  return <Suspense><Parties /></Suspense>;
}

type Filter = "all" | "owes" | PartyKind | "supplier";

function Parties() {
  const { state, upsertParty } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const editId = params.get("edit");
  const [edit, setEdit] = useState<Party | null>(() => (editId ? state.parties.find((p) => p.id === editId) ?? null : null));
  const [toast, setToast] = useState<string | null>(null);

  const led = useMemo(() => ledgers(state, todayISO()), [state]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.parties
      .filter((p) => {
        if (filter === "supplier") return p.type === "supplier";
        if (p.type !== "customer" && filter !== "all") return false;
        if (filter === "owes") return (led.get(p.id)?.balance ?? 0) > 0.5;
        if (filter !== "all" && (p.kind ?? "retail") !== filter) return false;
        return true;
      })
      .filter((p) => !s || p.name.toLowerCase().includes(s) || (p.gstin ?? "").toLowerCase().includes(s) || (p.phone ?? "").replace(/\D/g, "").includes(s) || (p.city ?? "").toLowerCase().includes(s))
      .map((p) => ({ p, l: led.get(p.id) }))
      .sort((a, b) => (b.l?.billed ?? 0) - (a.l?.billed ?? 0));
  }, [state, q, filter, led]);

  const kinds = [...new Set(state.parties.filter((p) => p.type === "customer").map((p) => p.kind ?? "retail"))];

  return (
    <div>
      <PageHeader title={tx("Customers")} sub={tx("Every customer's bills, payments and balance in one place.")}
        actions={<Button onClick={() => setEdit({ id: uid("p"), name: "", type: "customer", kind: "retail", state: state.business.state, stateCode: state.business.stateCode, creditDays: 15 })}><Plus size={16} />{tx("Add customer")}</Button>} />

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative sm:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input id="parties-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search name, phone, city or GSTIN")} className="field pl-9 bg-white" />
        </div>
        <Chips<Filter> value={filter} onChange={setFilter} options={[
          { v: "all", label: "All" },
          { v: "owes", label: "Owes money" },
          ...kinds.map((k) => ({ v: k as Filter, label: KIND_LABEL[k] })),
          { v: "supplier", label: "Suppliers" },
        ]} />
      </div>

      <Card className="mt-4">
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map(({ p, l }) => (
              <li key={p.id}>
                <Link href={`/app/parties/${p.id}`} className="p-4 flex items-center gap-3 hover:bg-soft">
                  <Avatar name={p.name} size={44} tone={l && l.overdue > 0 ? "bad" : p.type === "supplier" ? "navy" : "teal"} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{p.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-mute mt-0.5">
                      <Pill tone={p.type === "supplier" ? "gray" : "teal"}>{p.type === "supplier" ? "Supplier" : KIND_LABEL[p.kind ?? "retail"]}</Pill>
                      {p.city && <span>{p.city}</span>}
                      {p.phone && <span>· {p.phone}</span>}
                    </div>
                  </div>
                  <div className="text-right tnum">
                    {l && l.balance > 0.5
                      ? <><p className={cls("font-bold whitespace-nowrap", l.overdue > 0 && "text-bad")}>{money0(l.balance)}</p><p className="text-xs text-mute">{tx(l.overdue > 0 ? "overdue" : "to collect")}</p></>
                      : <><p className="font-semibold whitespace-nowrap text-mute">{money0(l?.billed ?? 0)}</p><p className="text-xs text-mute">{tx("business")}</p></>}
                  </div>
                  <ChevronRight size={18} className="text-mute" />
                </Link>
              </li>
            ))}
          </ul>
        ) : <Empty icon={<Users />} title={tx("No customers found")} />}
      </Card>

      <Modal open={!!edit} onClose={() => { setEdit(null); if (editId) router.replace("/app/parties"); }} title={tx(edit && state.parties.some((p) => p.id === edit.id) ? "Edit customer" : "Add customer")}>
        {edit && <PartyForm key={edit.id} party={edit} onSave={(p) => {
          upsertParty(p); setEdit(null); setToast("Saved");
          if (editId) router.push(`/app/parties/${p.id}`);
        }} />}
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
      <Field label={tx("Name")}><input id="pt-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={tx("Phone (for WhatsApp)")}><input id="pt-phone" className="field" inputMode="tel" value={f.phone ?? ""} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label={tx("City / area")}><input id="pt-city" className="field" value={f.city ?? ""} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
      </div>
      <Field label={tx("Type")}>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(KIND_LABEL) as PartyKind[]).map((k) => (
            <button type="button" key={k} data-on={f.type === "customer" && (f.kind ?? "retail") === k} className="chip" onClick={() => setF({ ...f, type: "customer", kind: k })}>{tx(KIND_LABEL[k])}</button>
          ))}
          <button type="button" data-on={f.type === "supplier"} className="chip" onClick={() => setF({ ...f, type: "supplier" })}>{tx("Supplier")}</button>
        </div>
      </Field>
      <Field label={tx("Udhaar allowed for (days)")} hint={tx("Bills on credit fall due after this many days.")}>
        <input id="pt-credit" className="field tnum" inputMode="numeric" value={f.creditDays ?? 15} onChange={(e) => setF({ ...f, creditDays: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
      </Field>
      <Field label={tx("Language for WhatsApp messages")} hint={tx("Payment reminders go to this customer in this language.")}>
        <select id="pt-lang" className="field" value={f.lang ?? ""} onChange={(e) => setF({ ...f, lang: (e.target.value || undefined) as Party["lang"] })}>
          <option value="">{tx("Same as the app")}</option>
          {LANGS.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.en}</option>)}
        </select>
      </Field>
      <Field label={tx("GSTIN (optional)")} hint={<span className={g.ok ? "text-ok" : "text-bad"}>{g.message.startsWith("Valid format · ") ? `${tx("Valid format")} · ${g.message.slice(15)}` : tx(g.message)}</span>}>
        <input id="pt-gstin" className="field uppercase tracking-wide" maxLength={15} value={f.gstin ?? ""} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} />
      </Field>
      {g.stateCode && <GstinFetch gstin={f.gstin ?? ""} onResult={(i) => setF({ ...f, name: f.name || i.tradeName || i.legalName, legalName: i.legalName, gstStatus: i.status, address: f.address || i.address, stateCode: i.stateCode, state: i.state })} />}
      <Field label={tx("State")} hint={tx("Filled from the GSTIN when there is one.")}>
        <select id="pt-state" className="field" disabled={!!g.stateCode} value={g.stateCode ?? f.stateCode} onChange={(e) => setF({ ...f, stateCode: e.target.value, state: STATES[e.target.value] })}>
          {Object.entries(STATES).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
        </select>
      </Field>
      <Field label={tx("Address")}><input id="pt-addr" className="field" value={f.address ?? ""} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      {err && <p className="text-bad text-sm" role="alert">{err}</p>}
      <Button className="w-full h-12">{tx("Save")}</Button>
    </form>
  );
}
