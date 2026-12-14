"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Droplets, Hammer, Paintbrush, ShoppingBasket, Sparkles, Store, Zap } from "lucide-react";
import { Logo } from "@/components/Logo";
import { GstinFetch } from "@/components/GstinFetch";
import { Button, Field, cls } from "@/components/ui";
import { STATES, validateGstin } from "@/lib/gst";
import { seedState } from "@/lib/seed";
import { TRADES, freshState, starterItems, type Trade } from "@/lib/starter";
import { useStore } from "@/lib/store";
import { LANGS } from "@/lib/i18n";
import type { Business, Lang } from "@/lib/types";
import { tx } from "@/lib/tx";

const ICON: Record<Trade, typeof Store> = { sanitary: Droplets, hardware: Hammer, electrical: Zap, paints: Paintbrush, kirana: ShoppingBasket, other: Store };

export default function Welcome() {
  const { state, cloud, startShop, setLang } = useStore();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [trade, setTrade] = useState<Trade>("sanitary");
  const [lang, setL] = useState<Lang>(state.lang);
  const [owner, setOwner] = useState("");
  const [b, setB] = useState<Business>({
    ...seedState().business,
    name: "", gstin: "", address: "", phone: cloud.phone ?? "", email: "", bankName: "", bankAccount: "", ifsc: "", upiId: "",
    terms: "Goods once sold will not be taken back.", invoicePrefix: "INV/26-27/", estimatePrefix: "EST/26-27/", logo: undefined, signature: undefined,
  });
  const [err, setErr] = useState("");
  const set = (p: Partial<Business>) => setB({ ...b, ...p });
  const g = validateGstin(b.gstin);

  function next() {
    setErr("");
    if (step === 1) {
      if (!b.name.trim()) return setErr("Enter your shop name.");
      if (b.gstin && !g.ok) return setErr(g.message);
      if (b.upiId && !/^[\w.\-]{2,}@[a-z]{2,}$/i.test(b.upiId.trim())) return setErr("UPI ID looks like name@bank.");
    }
    setStep(step + 1);
  }

  function finish(sample: boolean) {
    setLang(lang);
    if (sample) {
      const s = seedState();
      startShop({ ...s, lang });
    } else {
      const prefix = b.name.trim().split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 4) || "INV";
      startShop(freshState({ ...b, name: b.name.trim(), invoicePrefix: `${prefix}/26-27/`, estimatePrefix: `EST/26-27/` }, trade, owner.trim(), b.phone, lang));
    }
    try { localStorage.setItem("parchipe-onboarded", "1"); } catch {}
    router.push(sample ? "/app" : "/app/capture");
  }

  const items = starterItems(trade);
  const steps = ["Your shop", "Details", "Language", "Start"];

  return (
    <div className="max-w-xl mx-auto px-4 py-6 sm:py-10">
      <div className="flex items-center justify-between"><Logo /><span className="text-sm text-mute">Step {step + 1} of {steps.length}</span></div>
      <div className="mt-4 grid grid-cols-4 gap-1.5">{steps.map((s, i) => <div key={s} className={cls("h-1.5 rounded-full", i <= step ? "bg-teal" : "bg-line")} />)}</div>

      <div className="mt-6 rounded-3xl bg-white shadow-card border border-line p-5 sm:p-7 fade-up" key={step}>
        {step === 0 && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">{tx("What does your shop sell?")}</h1>
            <p className="text-mute mt-1">{tx("We add common items with their HSN and GST, and the names customers write, so the first parchi reads well.")}</p>
            <div className="grid sm:grid-cols-2 gap-2.5 mt-5">
              {TRADES.map((t) => {
                const I = ICON[t.id];
                return (
                  <button key={t.id} type="button" onClick={() => setTrade(t.id)}
                    className={cls("text-left rounded-2xl border-2 p-4 transition-colors", trade === t.id ? "border-teal bg-teal-50" : "border-line hover:bg-soft")}>
                    <div className="flex items-center gap-2.5"><I size={20} className={trade === t.id ? "text-teal-dark" : "text-mute"} /><span className="font-semibold">{t.label}</span></div>
                    <p className="text-xs text-mute mt-1.5">{t.hi} · {t.eg}</p>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">{tx("Shop details for your bills")}</h1>
            <p className="text-mute mt-1">{tx("You can change these any time in Settings.")}</p>
            <div className="grid gap-3.5 mt-5">
              <Field label={tx("Shop name")}><input id="w-name" className="field" value={b.name} onChange={(e) => set({ name: e.target.value })} placeholder="Sharma Sanitary Store" autoFocus /></Field>
              <Field label={tx("Your name")}><input id="w-owner" className="field" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Ramesh Sharma" /></Field>
              <Field label={tx("GSTIN (leave empty if not registered)")}>
                <div className="flex gap-2">
                  <input id="w-gstin" className="field uppercase" value={b.gstin} maxLength={15} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} placeholder="09ABCDE1234F1Z5" />
                  <GstinFetch gstin={b.gstin} onResult={(i) => set({ name: b.name || i.tradeName || i.legalName, address: i.address || b.address, state: i.state, stateCode: i.stateCode })} />
                </div>
              </Field>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <Field label={tx("State")}>
                  <select id="w-state" className="field" value={b.stateCode} onChange={(e) => set({ stateCode: e.target.value, state: STATES[e.target.value] })}>
                    {Object.entries(STATES).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
                  </select>
                </Field>
                <Field label={tx("Shop mobile")}><input id="w-phone" className="field" inputMode="tel" value={b.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
              </div>
              <Field label={tx("Address")}><input id="w-addr" className="field" value={b.address} onChange={(e) => set({ address: e.target.value })} placeholder="Shop no., market, city" /></Field>
              <Field label={tx("UPI ID for payments (optional)")}><input id="w-upi" className="field" value={b.upiId} onChange={(e) => set({ upiId: e.target.value.trim() })} placeholder="shopname@okaxis" /></Field>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">{tx("Which language for the app?")}</h1>
            <p className="text-mute mt-1">Menus and WhatsApp reminders use this language; other screens are in English or Hindi for now. Parchis in Hindi or English are read either way.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-5">
              {LANGS.map((l) => (
                <button key={l.id} type="button" onClick={() => setL(l.id)} className={cls("rounded-2xl border-2 p-4 text-left", lang === l.id ? "border-teal bg-teal-50" : "border-line hover:bg-soft")}>
                  <p className="text-lg font-bold">{l.name}</p><p className="text-xs text-mute">{l.en}</p>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">{tx("Ready. How do you want to start?")}</h1>
            <button type="button" onClick={() => finish(false)} className="mt-5 w-full text-left rounded-2xl border-2 border-teal bg-teal-50 p-5 hover:bg-teal-100">
              <div className="flex items-center gap-2"><Check size={20} className="text-teal-dark" /><p className="font-bold text-lg">{tx("Start my shop")}</p></div>
              <p className="text-sm text-mute mt-1">{b.name || "Your shop"} with {items.length ? `${items.length} common ${TRADES.find((t) => t.id === trade)?.label.toLowerCase()} items` : "an empty item list"}. Then scan your first parchi.</p>
              {items.length > 0 && <p className="text-xs text-mute mt-2 truncate">{items.slice(0, 4).map((i) => i.name).join(" · ")} …</p>}
            </button>
            <button type="button" onClick={() => finish(true)} className="mt-3 w-full text-left rounded-2xl border border-line p-5 hover:bg-soft">
              <div className="flex items-center gap-2"><Sparkles size={20} className="text-violet" /><p className="font-bold text-lg">{tx("Look around a sample shop first")}</p></div>
              <p className="text-sm text-mute mt-1">{tx("A wholesale shop with 2 months of bills, udhaar and reports. Start your own later from Settings.")}</p>
            </button>
          </>
        )}

        {err && <p className="mt-4 text-sm font-semibold text-bad">{err}</p>}

        {step < 3 && (
          <div className="mt-6 flex gap-3">
            {step > 0 && <Button variant="secondary" onClick={() => setStep(step - 1)}><ArrowLeft size={16} />{tx("Back")}</Button>}
            <Button className="flex-1" onClick={next}>{tx("Continue")}<ArrowRight size={16} /></Button>
          </div>
        )}
        {step === 3 && <button type="button" onClick={() => setStep(2)} className="mt-4 text-sm font-semibold text-mute hover:text-ink">{tx("← Back")}</button>}
      </div>
    </div>
  );
}
