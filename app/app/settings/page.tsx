"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, RefreshCw } from "lucide-react";
import { PLANS, rupees, type PlanId } from "@/lib/plans";
import { Button, Card, Field, PageHeader, Pill, Toast } from "@/components/ui";
import { STATES, validateGstin } from "@/lib/gst";
import { GstinFetch } from "@/components/GstinFetch";
import { TeamCard } from "@/components/Team";
import { uid, useStore } from "@/lib/store";
import { compressImage } from "@/lib/export";
import type { Business } from "@/lib/types";

export default function Settings() {
  const { state, updateBusiness, reset, setPlan, cloud } = useStore();
  const [b, setB] = useState<Business>(state.business);
  const [toast, setToast] = useState<string | null>(null);
  const g = validateGstin(b.gstin);
  const set = (p: Partial<Business>) => setB({ ...b, ...p });

  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings" sub="Your business details print on every bill." />

      <form onSubmit={(e) => {
        e.preventDefault();
        if (!b.gstin || !g.ok) { setToast("Please fix the GSTIN first"); return; }
        updateBusiness({ ...b, plan: state.business.plan, stateCode: g.stateCode ?? b.stateCode, state: STATES[g.stateCode ?? b.stateCode] ?? b.state });
        setToast("Business details saved");
      }}>
        <Card className="p-5 sm:p-6">
          <p className="font-bold text-lg">Business profile</p>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <Field label="Business name"><input id="s-name" className="field" value={b.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="GSTIN" hint={<span className={g.ok ? "text-ok" : "text-bad"}>{g.message}</span>}><input id="s-gstin" className="field uppercase" maxLength={15} value={b.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} /></Field>
            <div className="sm:col-span-2"><GstinFetch gstin={b.gstin} onResult={(i) => setB({ ...b, name: i.tradeName || i.legalName || b.name, address: i.address || b.address, stateCode: i.stateCode, state: i.state })} /></div>
            <Field label="Address"><input id="s-addr" className="field" value={b.address} onChange={(e) => set({ address: e.target.value })} /></Field>
            <Field label="Phone"><input id="s-phone" className="field" value={b.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
            <Field label="Email"><input id="s-email" type="email" className="field" value={b.email} onChange={(e) => set({ email: e.target.value })} /></Field>
            <Field label="UPI ID (printed on bills)"><input id="s-upi" className="field" value={b.upiId} onChange={(e) => set({ upiId: e.target.value })} /></Field>
            <Field label="Bank name"><input id="s-bank" className="field" value={b.bankName} onChange={(e) => set({ bankName: e.target.value })} /></Field>
            <Field label="Account number"><input id="s-acc" className="field" value={b.bankAccount} onChange={(e) => set({ bankAccount: e.target.value })} /></Field>
            <Field label="IFSC"><input id="s-ifsc" className="field uppercase" value={b.ifsc} onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })} /></Field>
            <Field label="Terms on bill"><input id="s-terms" className="field" value={b.terms} onChange={(e) => set({ terms: e.target.value })} /></Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6 mt-5">
          <p className="font-bold text-lg">Bill numbering and printing</p>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <Field label="Tax invoice prefix" hint={`Next: ${b.invoicePrefix}${String(b.nextInvoice).padStart(4, "0")}`}><input id="s-ip" className="field" value={b.invoicePrefix} onChange={(e) => set({ invoicePrefix: e.target.value })} /></Field>
            <Field label="Next invoice number"><input id="s-in" type="number" min={1} className="field" value={b.nextInvoice} onChange={(e) => set({ nextInvoice: Number(e.target.value) })} /></Field>
            <Field label="Estimate prefix" hint={`Next: ${b.estimatePrefix}${String(b.nextEstimate).padStart(4, "0")}`}><input id="s-ep" className="field" value={b.estimatePrefix} onChange={(e) => set({ estimatePrefix: e.target.value })} /></Field>
            <Field label="Default print size">
              <select id="s-print" className="field" value={b.printSize} onChange={(e) => set({ printSize: e.target.value as Business["printSize"] })}><option value="A4">A4</option><option value="80mm">Thermal 80 mm</option><option value="58mm">Thermal 58 mm</option></select>
            </Field>
          </div>
        </Card>
        <Card className="p-5 sm:p-6 mt-5">
          <h2 className="text-lg font-bold">How your bill looks</h2>
          <p className="text-sm text-mute mt-1">Logo and signature print on every bill. The UPI QR lets customers pay the exact amount by scanning.</p>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <ImagePick label="Shop logo" value={b.logo} onChange={(v) => set({ logo: v })} />
            <ImagePick label="Signature" value={b.signature} onChange={(v) => set({ signature: v })} />
          </div>
          <label className="mt-4 flex items-center gap-3 rounded-xl border border-line p-4 cursor-pointer">
            <input id="s-qr" type="checkbox" className="size-5 accent-[var(--color-teal)]" checked={b.showUpiQr !== false} onChange={(e) => set({ showUpiQr: e.target.checked })} />
            <span><span className="font-semibold block">Print a UPI QR for the amount due</span><span className="text-sm text-mute">Uses your UPI ID {b.upiId || "(add it above)"}</span></span>
          </label>
        </Card>
        <div className="mt-4 flex justify-end"><Button>Save changes</Button></div>
      </form>

      <TeamCard toast={setToast} />

      <div id="plan" className="scroll-mt-24" />
      <Card className="p-5 sm:p-6 mt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-bold text-lg">Plan</p>
            <p className="text-sm text-mute">You are on <b>{PLANS.find((p) => p.id === (state.business.plan ?? "pro"))!.name}</b>. Change it any time; your data stays as it is.</p>
          </div>
          <Link href="/pricing" className="text-sm font-semibold text-teal-dark hover:underline">Compare plans</Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          {PLANS.map((p) => {
            const current = (state.business.plan ?? "pro") === p.id;
            return (
              <div key={p.id} className={`rounded-xl border p-4 flex flex-col ${current ? "border-teal ring-2 ring-teal/20 bg-teal-50/40" : "border-line"}`}>
                <p className="font-bold">{p.name}</p>
                <p className="text-sm text-mute tnum">{p.monthly ? `${rupees(p.monthly)}${p.priceNote ? "+" : ""}/month` : "Free"}</p>
                <ul className="text-sm mt-3 space-y-1.5 flex-1">{p.highlights.slice(0, 3).map((h) => <li key={h} className="flex gap-1.5"><Check size={15} className="text-teal shrink-0 mt-0.5" />{h}</li>)}</ul>
                {current
                  ? <p className="mt-4 h-10 inline-flex items-center justify-center rounded-[10px] text-sm font-semibold text-teal-dark bg-teal-50">Current plan</p>
                  : <Button variant="secondary" className="mt-4" onClick={async () => { const err = await setPlan(p.id as PlanId); if (err) return setToast(err); setB((x) => ({ ...x, plan: p.id as PlanId })); setToast(`Plan changed to ${p.name}`); }}>Switch to {p.name}</Button>}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-mute mt-3">Demo: switching is instant and no payment is taken. Online payment (Razorpay / UPI) comes with launch.{cloud.on ? " Your plan is saved on the server." : " Log in to save your plan on the server."}</p>
      </Card>

      <Card className="p-5 sm:p-6 mt-5 border-bad/30">
        <p className="font-bold text-lg">Start again</p>
        <p className="text-sm text-mute">Set up your own shop with items for your trade, or go back to the sample shop. Both replace what is here now.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <Link href="/app/welcome" className="inline-flex items-center h-11 px-4 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark">Set up my own shop</Link>
          <Button variant="danger" onClick={() => { if (window.confirm("Reset all demo data? Your changes in this browser will be lost.")) { reset(); setTimeout(() => location.reload(), 50); } }}><RefreshCw size={16} />Reset to sample shop</Button>
        </div>
      </Card>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function ImagePick({ label, value, onChange }: { label: string; value?: string; onChange(v?: string): void }) {
  const [err, setErr] = useState("");
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-line p-3 min-h-20">
        {value ? <img src={value} alt={label} className="h-14 max-w-32 object-contain" /> : <span className="text-sm text-mute">None yet</span>}
        <div className="ml-auto flex gap-2">
          <label className="inline-flex items-center h-10 px-3 rounded-xl border border-line font-semibold text-sm cursor-pointer hover:bg-soft">
            {value ? "Change" : "Upload"}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setErr("");
              try { onChange(await compressImage(f, 400)); } catch (x) { setErr((x as Error).message); }
            }} />
          </label>
          {value && <button type="button" onClick={() => onChange(undefined)} className="h-10 px-3 rounded-xl text-sm font-semibold text-bad hover:bg-bad-50">Remove</button>}
        </div>
      </div>
      {err && <p className="text-bad text-xs mt-1">{err}</p>}
    </div>
  );
}
