"use client";

import { useCallback, useEffect, useState } from "react";
import { isInterstate } from "./gst";
import { includes, planById, type Feature } from "./plans";
import { useStore } from "./store";
import type { Bill, State, ZohoSync } from "./types";

export interface ZohoStatus { configured: boolean; connected: boolean; orgName: string | null; india?: boolean | null }

/** The shop's current plan, and whether it includes a feature. */
export function usePlan() {
  const { state } = useStore();
  const id = state.business.plan ?? "pro";
  return { id, plan: planById(id), has: (f: Feature) => includes(id, f) };
}

export function useZohoStatus() {
  const [status, setStatus] = useState<ZohoStatus | null>(null);
  const refresh = useCallback(() => {
    fetch("/api/zoho/status").then((r) => r.json()).then(setStatus).catch(() => setStatus({ configured: false, connected: false, orgName: null }));
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { status, refresh };
}

/** Sends one estimate to Zoho Books. With no Zoho app set up on the server, it records a demo sync. */
export async function syncEstimate(bill: Bill, state: State, status: ZohoStatus | null): Promise<ZohoSync> {
  const at = new Date().toISOString();
  if (!status?.connected) {
    if (status?.configured) return { status: "error", at, error: "Connect Zoho Books first (Integrations page)" };
    await new Promise((r) => setTimeout(r, 600));
    return { status: "demo", at, number: `EST-${String(Math.abs(hash(bill.id)) % 90000 + 10000)}` };
  }
  const party = state.parties.find((p) => p.id === bill.partyId);
  try {
    const r = await fetch("/api/zoho/estimates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        number: bill.number, date: bill.date, interstate: isInterstate(state.business, party),
        customer: { name: party?.name ?? "Walk-in customer", gstin: party?.gstin },
        lines: bill.lines.map((l) => ({ name: l.name, hsn: l.hsn, qty: l.qty, rate: l.rate, gst: l.gst })),
      }),
    });
    const j = await r.json();
    if (!r.ok) return { status: "error", at, error: j.error ?? "Sync failed" };
    return { status: "synced", at, id: j.id, number: j.number };
  } catch {
    return { status: "error", at, error: "Network error" };
  }
}

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}

export function zohoLabel(z?: ZohoSync) {
  if (!z) return { text: "Not synced", tone: "gray" as const };
  if (z.status === "synced") return { text: `Synced · ${z.number}`, tone: "ok" as const };
  if (z.status === "demo") return { text: `Synced (demo) · ${z.number}`, tone: "teal" as const };
  return { text: "Sync failed", tone: "bad" as const };
}

export interface GstinInfo {
  gstin: string; stateCode: string; state: string; pan: string; source: "live" | "demo";
  legalName: string; tradeName: string; status: string; registeredOn: string; type: string; address: string;
}

export async function lookupGstin(gstin: string): Promise<GstinInfo> {
  const r = await fetch(`/api/gstin/${encodeURIComponent(gstin.trim().toUpperCase())}`);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Lookup failed");
  return j as GstinInfo;
}
