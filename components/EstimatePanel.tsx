"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { Card, Pill } from "./ui";
import { billTotals, money, money0 } from "@/lib/gst";
import { useStore } from "@/lib/store";
import { zohoLabel } from "@/lib/zoho-client";
import { tx } from "@/lib/tx";

/** Dashboard block: estimate pipeline (open, converted, synced to Zoho) and the latest estimates. */
export function EstimatePanel() {
  const { state } = useStore();
  const d = useMemo(() => {
    const est = state.bills.filter((b) => b.type === "estimate" && b.status === "final")
      .map((b) => ({ b, t: billTotals(b, state.business, state.parties) }));
    const sum = (xs: typeof est) => xs.reduce((a, x) => a + x.t.total, 0);
    const open = est.filter((x) => !x.b.convertedTo);
    const conv = est.filter((x) => x.b.convertedTo);
    const synced = est.filter((x) => x.b.zoho && x.b.zoho.status !== "error");
    const scanned = est.filter((x) => x.b.docId);
    return { est, open, conv, synced, scanned, total: sum(est), openV: sum(open), convV: sum(conv), syncedV: sum(synced) };
  }, [state]);

  const bars = [
    { label: "Open", n: d.open.length, v: d.openV, c: "bg-warn" },
    { label: "Converted to invoice", n: d.conv.length, v: d.convV, c: "bg-ok" },
    { label: "Synced to Zoho Books", n: d.synced.length, v: d.syncedV, c: "bg-teal" },
  ];

  return (
    <Card className="p-5 mt-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-bold">{tx("Estimates")}</p>
          <p className="text-xs text-mute">{tx("{n} estimates worth {amount} · {m} made from scanned parchis", { n: d.est.length, amount: money0(d.total), m: d.scanned.length })}</p>
        </div>
        <Link href="/app/estimates" className="text-sm font-semibold text-teal-dark inline-flex items-center gap-1 hover:underline">{tx("All estimates")}<ArrowRight size={14} /></Link>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-6 mt-4">
        <ul className="space-y-4">
          {bars.map((b) => (
            <li key={b.label}>
              <div className="flex justify-between text-sm"><span>{tx(b.label)} <span className="text-mute">· {b.n}</span></span><span className="font-semibold tnum">{money0(b.v)}</span></div>
              <div className="h-2.5 rounded-full bg-soft mt-1.5"><div className={`h-full rounded-full ${b.c}`} style={{ width: `${d.est.length ? (b.n / d.est.length) * 100 : 0}%` }} /></div>
            </li>
          ))}
        </ul>
        <ul className="divide-y divide-line">
          {d.est.slice(0, 5).map(({ b, t }) => {
            const z = zohoLabel(b.zoho);
            return (
              <li key={b.id}>
                <Link href={`/app/bills/${b.id}`} className="flex items-center gap-3 py-2.5 hover:bg-soft rounded-lg px-2 -mx-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{state.parties.find((p) => p.id === b.partyId)?.name}</p>
                    <p className="text-xs text-mute">{b.number} · {b.date}</p>
                  </div>
                  <Pill tone={b.convertedTo ? "ok" : "warn"}>{b.convertedTo ? "Converted" : "Open"}</Pill>
                  <Pill tone={z.tone}>{b.zoho ? "Zoho ✓" : tx("Not in Zoho")}</Pill>
                  <span className="text-sm font-semibold tnum w-28 text-right">{money(t.total)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}
