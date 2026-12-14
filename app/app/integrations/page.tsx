"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BadgeCheck, Check, Clock, Download, ExternalLink, Link2, Unplug } from "lucide-react";
import { Button, Card, PageHeader, Pill, Toast, cls } from "@/components/ui";
import { billsCSV, download, itemsCSV } from "@/lib/export";
import { TallyCard } from "@/components/TallyCard";
import { useStore } from "@/lib/store";
import { usePlan, useZohoStatus } from "@/lib/zoho-client";
import { planById, type PlanId } from "@/lib/plans";
import { UpgradeNote } from "@/components/UpgradeNote";
import { tx } from "@/lib/tx";

type Status = "live" | "available" | "soon" | "later";
interface Platform { name: string; mark: string; color: string; category: string; what: string; status: Status; plan?: PlanId }

const PLATFORMS: Platform[] = [
  { name: "Zoho Books", mark: "Z", color: "#E42527", category: "Accounting", what: "Each shop connects its own Zoho account. Estimates go across with customer, HSN and GST.", status: "live", plan: "pro" },
  { name: "GSTIN lookup", mark: "GST", color: "#1F4E8C", category: "Government", what: "Fetch a business’s legal name, address and status from its GSTIN.", status: "live" },
  { name: "Excel / CSV", mark: "XLS", color: "#1D6F42", category: "Export", what: "Bills, estimates and items as spreadsheets.", status: "available" },
  { name: "Tally (XML file)", mark: "T", color: "#2B3A8C", category: "Accounting", what: "Tax invoices as Tally sales vouchers to import.", status: "available" },
  { name: "WhatsApp share", mark: "WA", color: "#25D366", category: "Messaging", what: "Send a bill to the customer from your phone.", status: "available" },
  { name: "TallyPrime (live sync)", mark: "T", color: "#2B3A8C", category: "Accounting", what: "Approved bills post to Tally automatically.", status: "soon", plan: "pro" },
  { name: "GST e-invoice (IRN)", mark: "IRN", color: "#1F4E8C", category: "Government", what: "IRN and signed QR through a GST service provider.", status: "soon", plan: "pro" },
  { name: "E-way bill", mark: "EWB", color: "#1F4E8C", category: "Government", what: "E-way bill from the same invoice.", status: "soon", plan: "pro" },
  { name: "WhatsApp Business", mark: "WA", color: "#25D366", category: "Messaging", what: "Customers send a parchi on WhatsApp, get the bill back.", status: "soon", plan: "enterprise" },
  { name: "Razorpay / UPI", mark: "₹", color: "#0C2451", category: "Payments", what: "Payment link on every bill.", status: "soon" },
  { name: "Busy", mark: "B", color: "#6B3FA0", category: "Accounting", what: "Bills into Busy accounting software.", status: "later" },
  { name: "Marg ERP", mark: "M", color: "#C2410C", category: "Accounting", what: "Bills into Marg ERP.", status: "later" },
  { name: "Google Drive", mark: "GD", color: "#1A73E8", category: "Storage", what: "Daily backup of bills and parchi photos.", status: "later" },
  { name: "Open API", mark: "API", color: "#13233F", category: "Developers", what: "Connect any software to ParchiPe.", status: "later" },
];

const STATUS: Record<Status, { label: string; tone: "ok" | "teal" | "gray" | "warn" }> = {
  live: { label: "Connect now", tone: "ok" },
  available: { label: "Available", tone: "teal" },
  soon: { label: "Coming next", tone: "warn" },
  later: { label: "Planned", tone: "gray" },
};

const ZOHO_MSG: Record<string, string> = {
  connected: "Zoho Books connected",
  upgrade: "Zoho Books sync is part of the Professional plan. Upgrade in Settings → Plan.",
  connected_not_india: "Zoho Books connected. This organisation is not on Indian GST, so GSTIN and HSN will not be sent.",
  not_configured: "Zoho is not set up on the server yet. Estimates sync in demo mode for now.",
  denied: "Zoho sign-in was cancelled",
  no_org: "No Zoho Books organization found on that account",
  no_refresh: "Zoho did not give a long-term token. Please connect again.",
  error: "Could not connect to Zoho Books",
};

export default function IntegrationsPage() {
  return <Suspense><Integrations /></Suspense>;
}

function Integrations() {
  const { state } = useStore();
  const { status, refresh } = useZohoStatus();
  const { plan, has } = usePlan();
  const zohoOk = has("zoho");
  const params = useSearchParams();
  const [toast, setToast] = useState<string | null>(null);
  const [cat, setCat] = useState("All");
  useEffect(() => { const z = params.get("zoho"); if (z) setToast(ZOHO_MSG[z] ?? null); }, [params]);

  const est = state.bills.filter((b) => b.type === "estimate" && b.status === "final");
  const synced = est.filter((b) => b.zoho && b.zoho.status !== "error").length;
  const cats = ["All", ...new Set(PLATFORMS.map((p) => p.category))];
  const list = PLATFORMS.filter((p) => cat === "All" || p.category === cat);

  return (
    <div>
      <PageHeader title={tx("Integrations")} sub={tx("ParchiPe keeps all your data. These platforms receive approved estimates and bills, or bring in business details.")} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6">
          <div className="flex items-start gap-4">
            <span className="size-12 rounded-xl grid place-items-center text-white font-bold" style={{ background: "#E42527" }}>Z</span>
            <div className="flex-1">
              <p className="font-bold text-lg">{tx("Zoho Books")}</p>
              <p className="text-sm text-mute">{tx("Estimates go to Zoho Books with customer, HSN and GST, so your accountant gets the financial reports there.")}</p>
            </div>
            {!zohoOk ? <Pill tone="navy">{tx("Professional plan")}</Pill> : status?.connected ? <Pill tone="ok">{tx("Connected")}</Pill> : <Pill tone={status?.configured ? "warn" : "gray"}>{tx(status?.configured ? "Not connected" : "Demo mode")}</Pill>}
          </div>
          <div className="grid grid-cols-3 gap-3 mt-5 text-center">
            <div className="rounded-xl bg-soft p-3"><p className="text-2xl font-bold tnum">{est.length}</p><p className="text-xs text-mute">{tx("Estimates")}</p></div>
            <div className="rounded-xl bg-soft p-3"><p className="text-2xl font-bold tnum">{synced}</p><p className="text-xs text-mute">{tx("Synced")}</p></div>
            <div className="rounded-xl bg-soft p-3"><p className="text-2xl font-bold tnum">{est.length - synced}</p><p className="text-xs text-mute">{tx("Waiting")}</p></div>
          </div>
          {!zohoOk ? <div className="mt-5"><UpgradeNote feature="zoho" /></div> : <>
          <p className="text-xs text-mute mt-4">{tx("Included in your {plan} plan. Each shop signs in with its own Zoho account; ParchiPe never sees the Zoho password.", { plan: tx(plan.name) })}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {status?.connected ? (
              <>
                <p className="text-sm flex-1 self-center">{tx("Organization:")} <b>{status.orgName}</b></p>
                <Button variant="secondary" onClick={async () => { await fetch("/api/zoho/status", { method: "DELETE" }); refresh(); setToast("Zoho Books disconnected"); }}><Unplug size={16} />{tx("Disconnect")}</Button>
              </>
            ) : (
              <a href="/api/zoho/connect" className="inline-flex items-center gap-2 rounded-[10px] px-4 min-h-[42px] font-semibold bg-teal text-white hover:bg-teal-dark"><Link2 size={16} />{tx("Connect Zoho Books")}</a>
            )}
            <a href="/app/estimates" className="inline-flex items-center gap-2 rounded-[10px] px-4 min-h-[42px] font-semibold border border-line hover:bg-soft">{tx("Open estimates")}</a>
          </div>
          {status?.connected && status.india === false && <p className="text-xs text-warn mt-3">{tx("This Zoho organisation is not on Indian GST. Estimates will sync without GSTIN and HSN.")}</p>}
          {!status?.configured && <p className="text-xs text-mute mt-3">{tx("Demo mode: syncing shows how it works but sends nothing. It switches to real Zoho Books when the Zoho app keys are added on the server.")}</p>}
          </>}
        </Card>

        <TallyCard />
        <Card className="p-6">
          <div className="flex items-start gap-4">
            <span className="size-12 rounded-xl grid place-items-center text-white font-bold text-sm" style={{ background: "#1F4E8C" }}>{tx("GST")}</span>
            <div className="flex-1">
              <p className="font-bold text-lg">{tx("GSTIN lookup")}</p>
              <p className="text-sm text-mute">{tx("Type a GSTIN and ParchiPe fills in the legal name, trade name, address, state and registration status.")}</p>
            </div>
            <Pill tone="ok">{tx("On")}</Pill>
          </div>
          <ul className="mt-5 space-y-2 text-sm">
            <li className="flex gap-2"><BadgeCheck size={16} className="text-ok shrink-0 mt-0.5" />{tx("Your business: Settings → Fetch business details")}</li>
            <li className="flex gap-2"><BadgeCheck size={16} className="text-ok shrink-0 mt-0.5" />{tx("Customers: add or edit a customer, enter GSTIN, Fetch")}</li>
            <li className="flex gap-2"><BadgeCheck size={16} className="text-ok shrink-0 mt-0.5" />{tx("Check digit and state code verified before any lookup")}</li>
          </ul>
          <div className="flex flex-wrap gap-2 mt-5">
            <a href="/app/settings" className="inline-flex items-center gap-2 rounded-[10px] px-4 min-h-[42px] font-semibold border border-line hover:bg-soft">{tx("Try it in Settings")}</a>
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mt-10">
        <h2 className="font-bold text-lg">{tx("All supported platforms")}</h2>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => <button key={c} onClick={() => setCat(c)} className={cls("px-3 h-9 rounded-lg text-sm font-semibold border", cat === c ? "bg-navy text-white border-navy" : "border-line bg-white hover:bg-soft")}>{tx(c)}</button>)}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
        {list.map((p) => (
          <Card key={p.name} className="p-5 flex gap-4">
            <span className="size-11 rounded-xl grid place-items-center text-white font-bold text-xs shrink-0" style={{ background: p.color }}>{p.mark}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{p.name}</p>
                <Pill tone={STATUS[p.status].tone}>{p.status === "live" || p.status === "available" ? <><Check size={12} className="inline mr-0.5" />{tx(STATUS[p.status].label)}</> : <><Clock size={12} className="inline mr-0.5" />{tx(STATUS[p.status].label)}</>}</Pill>
              </div>
              <p className="text-xs text-mute mt-0.5">{tx(p.category)} · {p.plan ? tx("{plan} plan and up", { plan: tx(planById(p.plan).name) }) : tx("All plans")}</p>
              <p className="text-sm mt-2">{tx(p.what)}</p>
            </div>
          </Card>
        ))}
      </div>

      <h2 className="font-bold text-lg mt-10">{tx("Download your data")}</h2>
      <div className="flex flex-wrap gap-2 mt-3">
        <Button variant="secondary" onClick={() => download("parchipe-bills.csv", billsCSV(state.bills, state.business, state.parties), "text/csv")}><Download size={16} />Bills (Excel / CSV)</Button>
        <Button variant="secondary" onClick={() => download("parchipe-items.csv", itemsCSV(state.items), "text/csv")}><Download size={16} />Items (Excel / CSV)</Button>
        <Button variant="secondary" onClick={() => download("parchipe-backup.json", JSON.stringify(state, null, 2), "application/json")}><ExternalLink size={16} />Full backup (JSON)</Button>
      </div>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
