"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, LogOut, Monitor, ShieldCheck, Smartphone, X } from "lucide-react";
import { Button, Card, PageHeader, Pill, cls } from "@/components/ui";
import { ROLES, can, type Can } from "@/lib/roles";
import { useStore } from "@/lib/store";
import { tx } from "@/lib/tx";

interface Sess { sid: string; phone: string; role: string; device: string | null; ip: string | null; created_at: string; last_seen: string; name?: string | null }
interface Ev { phone: string; ok: boolean; device: string | null; ip: string | null; at: string }

const when = (iso: string) => {
  const d = new Date(iso), mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 2) return "Active now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
};
const mask = (p: string) => `+91 ${p.slice(0, 2)}xxx x${p.slice(-4)}`;

const LOCKS = [0, 15, 30, 60, 240];

export default function Security() {
  const { state, cloud, updateBusiness } = useStore();
  const [data, setData] = useState<{ me: string | null; sessions: Sess[]; events: Ev[] } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!cloud.on) return;
    fetch("/api/security").then(async (r) => {
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? "Could not load"); else setData(j);
    }).catch(() => setErr("Could not reach the server"));
  }, [cloud.on]);
  useEffect(load, [load]);

  async function act(body: object) {
    setBusy(true);
    await fetch("/api/security", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    load();
  }

  const lock = state.business.autoLockMins ?? 0;
  const rows: { c: Can; label: string }[] = [
    { c: "edit", label: "Scan parchis, make bills, take payments" },
    { c: "cancelBills", label: "Cancel bills" },
    { c: "deletePayments", label: "Delete payments" },
    { c: "reports", label: "See reports and insights" },
    { c: "settings", label: "Change shop settings and integrations" },
    { c: "team", label: "Add or remove team members" },
    { c: "plan", label: "Change plan" },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title={tx("Security")} sub={tx("Where your shop is logged in, who logged in, and what each role can do.")} />

      <Card className="p-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div><p className="font-bold text-[17px]">{tx("Logged-in devices")}</p><p className="text-sm text-mute">{tx("Sign out a phone you lost or a staff member who left.")}</p></div>
          {cloud.on && data && data.sessions.length > 1 && (
            <Button variant="secondary" disabled={busy} onClick={() => act({ action: "others" })}><LogOut size={16} />{tx("Sign out all other devices")}</Button>
          )}
        </div>
        {!cloud.on ? (
          <div className="mt-4 rounded-xl bg-soft p-4 text-sm">
            <p className="font-semibold">{tx("Only this device")}</p>
            <p className="text-mute mt-1">{tx("This shop is saved on this device. Log in with your mobile number to save online, then every phone and computer that logs in shows here.")}</p>
          </div>
        ) : err ? <p className="text-bad text-sm mt-3">{err}</p> : !data ? <p className="text-mute text-sm mt-3">{tx("Loading…")}</p> : (
          <ul className="mt-3 divide-y divide-line">
            {data.sessions.map((s) => {
              const phone = /Android|iPhone/.test(s.device ?? "");
              const mine = s.sid === data.me;
              return (
                <li key={s.sid} className="py-3 flex items-center gap-3">
                  <span className="size-10 rounded-xl bg-soft grid place-items-center text-mute">{phone ? <Smartphone size={18} /> : <Monitor size={18} />}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{s.device ?? "Unknown device"} {mine && <Pill tone="teal">{tx("This device")}</Pill>}</p>
                    <p className="text-xs text-mute truncate">{s.name ?? (s.phone === cloud.phone ? "Owner" : s.role)} · {mask(s.phone)} · {when(s.last_seen)}{s.ip ? ` · ${s.ip}` : ""}</p>
                  </div>
                  {!mine && <Button variant="ghost" disabled={busy} onClick={() => act({ action: "revoke", sid: s.sid })} className="text-bad">{tx("Sign out")}</Button>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <p className="font-bold text-[17px]">{tx("Sign out when not in use")}</p>
        <p className="text-sm text-mute">{tx("On a shared shop computer, log out by itself after no use for:")}</p>
        <div className="flex flex-wrap gap-2 mt-3">
          {LOCKS.map((m) => (
            <button key={m} onClick={() => updateBusiness({ autoLockMins: m })} className="chip" data-on={lock === m}>{m === 0 ? tx("Never") : m < 60 ? tx("{n} min", { n: m }) : tx(m > 60 ? "{n} hours" : "{n} hour", { n: m / 60 })}</button>
          ))}
        </div>
      </Card>

      {cloud.on && data && (
        <Card className="p-5">
          <p className="font-bold text-[17px]">{tx("Login history")}</p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {data.events.map((e, i) => (
              <li key={i} className="py-2.5 flex items-center gap-3">
                <span className={cls("size-7 rounded-full grid place-items-center", e.ok ? "bg-ok-50 text-ok" : "bg-bad-50 text-bad")}>{e.ok ? <Check size={14} /> : <X size={14} />}</span>
                <span className="flex-1 min-w-0 truncate">{e.ok ? "Logged in" : "Wrong code"} · {mask(e.phone)} · {e.device ?? "Unknown"}</span>
                <span className="text-mute whitespace-nowrap">{when(e.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="p-5 pb-3 flex items-center gap-2"><ShieldCheck size={18} className="text-teal" /><p className="font-bold text-[17px]">{tx("Who can do what")}</p></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[560px]">
            <thead className="bg-soft text-mute text-xs"><tr><th className="text-left p-3 font-semibold">{tx("Action")}</th>{ROLES.map((r) => <th key={r.role} className="p-3 font-semibold text-center">{tx(r.role)}</th>)}</tr></thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.c} className="border-t border-line">
                  <td className="p-3">{tx(x.label)}</td>
                  {ROLES.map((r) => <td key={r.role} className="p-3 text-center">{can(r.role, x.c) ? <Check size={16} className="inline text-ok" /> : <X size={16} className="inline text-mute/50" />}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-mute p-4">{tx("The server checks these rules on every save, so a staff phone cannot change what its role does not allow.")}</p>
      </Card>
    </div>
  );
}
