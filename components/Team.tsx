"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { Avatar, Button, Card, Field, Pill } from "./ui";
import { planById } from "@/lib/plans";
import { ROLES, can, type Role } from "@/lib/roles";
import { uid, useStore } from "@/lib/store";
import { tx } from "@/lib/tx";

interface Row { phone: string; name: string; role: Role; added_at?: string }

/** Team members. Online: kept on the server, and each member logs in with their own mobile. Demo: on this device. */
export function TeamCard({ toast }: { toast: (s: string) => void }) {
  const { state, cloud, addMember, removeMember, tryRole } = useStore();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [m, setM] = useState({ name: "", phone: "", role: "Staff" as Role });
  const [busy, setBusy] = useState(false);
  const owner = can(cloud.role, "team");
  const limit = planById(state.business.plan).limits.users;

  const load = useCallback(() => {
    if (!cloud.on) return;
    fetch("/api/team").then((r) => r.json()).then((j) => setRows(j.members ?? [])).catch(() => setRows([]));
  }, [cloud.on]);
  useEffect(load, [load]);

  const list: Row[] = cloud.on
    ? [{ phone: cloud.phone ?? "", name: state.members.find((x) => x.role === "Owner")?.name ?? "Owner", role: "Owner" }, ...(rows ?? [])]
    : state.members.map((x) => ({ phone: x.phone, name: x.name, role: x.role as Role }));
  const full = limit !== null && list.length >= limit;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const phone = m.phone.replace(/\D/g, "").slice(-10);
    if (!m.name.trim() || !/^[6-9]\d{9}$/.test(phone)) return toast("Enter a name and a 10-digit mobile");
    if (!cloud.on) {
      addMember({ id: uid("m"), name: m.name.trim(), phone, role: m.role });
      setM({ name: "", phone: "", role: "Staff" });
      return toast("Added on this device");
    }
    setBusy(true);
    const r = await fetch("/api/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...m, phone }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast(j.error ?? "Could not add");
    setM({ name: "", phone: "", role: "Staff" });
    toast(`${m.name.trim()} can now log in with ${phone}`);
    load();
  }

  async function remove(x: Row) {
    if (!confirm(tx("Remove {name}? They are signed out on every device.", { name: x.name }))) return;
    if (!cloud.on) { const id = state.members.find((y) => y.phone === x.phone)?.id; if (id) removeMember(id); return; }
    await fetch(`/api/team?phone=${x.phone}`, { method: "DELETE" });
    load();
  }

  return (
    <Card className="p-5 sm:p-6 mt-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="font-bold text-lg">{tx("Team")}</p>
          <p className="text-sm text-mute">{tx("Each person logs in with their own mobile number.")} {limit === null ? tx("No limit on users.") : tx("{n} of {max} users on your plan.", { n: list.length, max: limit })}</p>
        </div>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {list.map((x) => (
          <li key={x.phone + x.role} className="flex items-center gap-3 py-3">
            <Avatar name={x.name} size={40} />
            <div className="flex-1 min-w-0"><p className="font-semibold truncate">{x.name}</p><p className="text-xs text-mute">+91 {x.phone} · {tx(ROLES.find((r) => r.role === x.role)?.what ?? "")}</p></div>
            <Pill tone={x.role === "Owner" ? "navy" : x.role === "Accountant" ? "violet" : "gray"}>{tx(x.role)}</Pill>
            {x.role !== "Owner" && owner && <button onClick={() => remove(x)} className="size-9 grid place-items-center rounded-lg text-mute hover:text-bad hover:bg-soft" aria-label={`Remove ${x.name}`}><Trash2 size={16} /></button>}
          </li>
        ))}
      </ul>
      {owner && !full && (
        <form className="grid sm:grid-cols-[1fr_1fr_150px_auto] gap-3 mt-3 items-end" onSubmit={add}>
          <Field label={tx("Name")}><input id="m-name" className="field" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Field>
          <Field label={tx("Mobile")}><input id="m-phone" className="field" inputMode="tel" value={m.phone} onChange={(e) => setM({ ...m, phone: e.target.value })} /></Field>
          <Field label={tx("Role")}><select id="m-role" className="field" value={m.role} onChange={(e) => setM({ ...m, role: e.target.value as Role })}><option>Manager</option><option>Staff</option><option>Accountant</option></select></Field>
          <Button variant="secondary" disabled={busy}><UserPlus size={16} />{tx("Add")}</Button>
        </form>
      )}
      {owner && full && <p className="text-sm text-mute mt-3">Your plan allows {limit} users. Change plan below to add more.</p>}

      {!cloud.on && (
        <div className="mt-5 rounded-xl bg-soft p-4">
          <p className="font-semibold text-sm">{tx("See the app as another role")}</p>
          <p className="text-xs text-mute">{tx("Demo only: check what a staff member or accountant sees.")}</p>
          <div className="flex flex-wrap gap-2 mt-2.5">
            {ROLES.map((r) => <button key={r.role} type="button" className="chip" data-on={cloud.role === r.role} onClick={() => tryRole(r.role)}>{tx(r.role)}</button>)}
          </div>
        </div>
      )}
    </Card>
  );
}
