"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, Receipt } from "lucide-react";
import { Button, Card, Pill, cls } from "./ui";
import { PLANS, rupees, type PlanId } from "@/lib/plans";
import { useStore } from "@/lib/store";
import { tx } from "@/lib/tx";

interface Order { order_id: string; plan: PlanId; billing: string; amount: number; status: string; payment_id: string | null; created_at: string; paid_at: string | null }
interface Status { online: boolean; gst: number; plan?: PlanId; billing?: string | null; paid_until?: string | null; orders: Order[] }

type RzpResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window { Razorpay?: new (o: Record<string, unknown>) => { open(): void; on(ev: string, f: (r: { error?: { description?: string } }) => void): void } }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((res) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => res(true);
    s.onerror = () => res(false);
    document.body.appendChild(s);
  });
}

const dmy = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Plans and payment. With Razorpay keys on the server, paid plans are bought by UPI, card or netbanking. */
export function PlanCard({ toast }: { toast: (s: string) => void }) {
  const { state, cloud, setPlan, updateBusiness } = useStore();
  const [st, setSt] = useState<Status | null>(null);
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [busy, setBusy] = useState<PlanId | null>(null);
  const current = state.business.plan ?? "pro";
  const pay = !!st?.online && cloud.on;
  const gst = st?.gst ?? 18;

  const load = useCallback(() => {
    fetch("/api/billing").then((r) => r.json()).then(setSt).catch(() => setSt({ online: false, gst: 18, orders: [] }));
  }, []);
  useEffect(load, [load]);

  async function buy(id: PlanId) {
    const name = PLANS.find((p) => p.id === id)!.name;
    if (!pay || id === "free") {
      if (id === "free" && st?.paid_until && new Date(st.paid_until) > new Date() && !confirm(`Move to Free now? The paid time left (until ${dmy(st.paid_until)}) is not refunded.`)) return;
      const err = await setPlan(id);
      if (err) return toast(err);
      toast(`Plan changed to ${name}`);
      return load();
    }
    setBusy(id);
    const ok = await loadCheckout();
    if (!ok || !window.Razorpay) { setBusy(null); return toast("Could not open the payment page. Check internet."); }
    const r = await fetch("/api/billing/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: id, billing }) });
    const o = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(null); return toast(o.error ?? "Could not start the payment."); }
    const rzp = new window.Razorpay({
      key: o.keyId, amount: o.amount, currency: "INR", order_id: o.orderId,
      name: "ParchiPe", description: `${name} plan, ${billing}`,
      prefill: { contact: `+91${o.phone}`, name: state.business.name },
      notes: { shop: state.business.name },
      theme: { color: "#0e9384" },
      handler: async (resp: RzpResponse) => {
        const v = await fetch("/api/billing/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(resp) });
        const j = await v.json().catch(() => ({}));
        setBusy(null);
        if (!v.ok) return toast(j.error ?? "Payment received but not confirmed yet. It will update in a few minutes.");
        updateBusiness({ plan: j.plan });
        toast(`Paid. You are on ${name} until ${dmy(j.paidUntil)}.`);
        load();
      },
      modal: { ondismiss: () => setBusy(null) },
    });
    rzp.on("payment.failed", (e) => { setBusy(null); toast(e.error?.description ?? "Payment failed. No money was taken."); });
    rzp.open();
  }

  const price = (p: (typeof PLANS)[number]) => {
    const base = billing === "yearly" ? p.yearly : p.monthly;
    if (base === 0) return "Free";
    if (base === null || p.priceNote) return p.monthly ? `${rupees(p.monthly)}+/month` : "Ask us";
    return `${rupees(base)}/${billing === "yearly" ? "year" : "month"}`;
  };

  return (
    <Card className="p-5 sm:p-6 mt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold text-lg">{tx("Plan")}</p>
          <p className="text-sm text-mute">
            {tx("You are on")} <b>{PLANS.find((p) => p.id === current)!.name}</b>
            {st?.paid_until && current !== "free" ? <>, {tx("paid until")} <b>{dmy(st.paid_until)}</b></> : null}. {tx("Your data stays the same on every plan.")}
          </p>
        </div>
        <div className="flex rounded-xl bg-soft p-1 text-sm font-semibold">
          {(["monthly", "yearly"] as const).map((b) => (
            <button key={b} type="button" onClick={() => setBilling(b)} className={cls("px-3 h-8 rounded-lg", billing === b ? "bg-white shadow-card" : "text-mute")}>
              {tx(b === "monthly" ? "Monthly" : "Yearly · 2 months free")}
            </button>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        {PLANS.map((p) => {
          const isCur = current === p.id;
          const custom = !!p.priceNote;
          const base = billing === "yearly" ? p.yearly : p.monthly;
          return (
            <div key={p.id} className={cls("rounded-xl border p-4 flex flex-col", isCur ? "border-teal ring-2 ring-teal/20 bg-teal-50/40" : "border-line")}>
              <p className="font-bold">{tx(p.name)}</p>
              <p className="text-sm text-mute tnum">{price(p)}{pay && base && !custom ? ` + ${gst}% GST` : ""}</p>
              <ul className="text-sm mt-3 space-y-1.5 flex-1">{p.highlights.slice(0, 3).map((h) => <li key={h} className="flex gap-1.5"><Check size={15} className="text-teal shrink-0 mt-0.5" />{tx(h)}</li>)}</ul>
              {custom ? (
                <Link href="/pricing" className="mt-4 h-10 inline-flex items-center justify-center rounded-[10px] border border-line text-sm font-semibold hover:bg-soft">{tx("Ask for a quote")}</Link>
              ) : isCur && !(pay && p.id !== "free") ? (
                <p className="mt-4 h-10 inline-flex items-center justify-center rounded-[10px] text-sm font-semibold text-teal-dark bg-teal-50">{tx("Current plan")}</p>
              ) : (
                <Button variant={isCur ? "primary" : "secondary"} className="mt-4" disabled={!!busy} onClick={() => buy(p.id)}>
                  {busy === p.id && <LoaderCircle size={16} className="animate-spin" />}
                  {p.id === "free" ? tx("Switch to {plan}", { plan: tx("Free") }) : pay ? `${tx(isCur ? "Renew" : "Pay")} ${rupees(Math.round((base ?? 0) * (1 + gst / 100)))}` : tx("Switch to {plan}", { plan: tx(p.name) })}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-mute mt-3">
        {pay ? "Pay by UPI, card or netbanking through Razorpay. Paying early adds the time to what you have left."
          : st?.online ? "Log in with your mobile number to buy a plan."
          : `${tx("Demo: switching is instant and no payment is taken.")}${cloud.on ? " " + tx("Your plan is saved on the server.") : ""}`}
      </p>

      {!!st?.orders.length && (
        <div className="mt-5 pt-4 border-t border-line">
          <p className="font-semibold text-sm flex items-center gap-2"><Receipt size={16} />{tx("Payments")}</p>
          <ul className="mt-2 divide-y divide-line text-sm">
            {st.orders.map((o) => (
              <li key={o.order_id} className="py-2.5 flex items-center gap-3">
                <span className="flex-1 min-w-0 truncate">{PLANS.find((p) => p.id === o.plan)?.name}, {o.billing} · {dmy(o.paid_at ?? o.created_at)}</span>
                <span className="tnum font-semibold">{rupees(Math.round(o.amount / 100))}</span>
                <Pill tone={o.status === "paid" ? "ok" : "bad"}>{o.status === "paid" ? "Paid" : "Failed"}</Pill>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
