"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { minPlanFor, rupees, type Feature } from "@/lib/plans";

const WHAT: Record<Feature, string> = {
  zoho: "Zoho Books sync",
  aiReader: "The AI reader for handwriting",
  tallyXml: "Tally XML export",
  gstinLookup: "GSTIN lookup",
};

/** Shown in place of a feature the shop's plan does not include. */
export function UpgradeNote({ feature, compact }: { feature: Feature; compact?: boolean }) {
  const p = minPlanFor(feature);
  if (compact) {
    return (
      <Link href="/pricing" className="inline-flex items-center gap-1.5 rounded-[10px] px-3 min-h-9 text-sm font-semibold border border-teal/40 text-teal-dark bg-teal-50 hover:bg-teal-50/70">
        <Lock size={14} />{p.name} plan
      </Link>
    );
  }
  return (
    <div className="flex items-start gap-3 rounded-xl border border-teal/30 bg-teal-50 p-4">
      <span className="size-9 rounded-lg bg-white grid place-items-center text-teal-dark shrink-0"><Lock size={16} /></span>
      <div className="flex-1 text-sm">
        <p className="font-semibold">{WHAT[feature]} is part of the {p.name} plan</p>
        <p className="text-mute mt-0.5">From {rupees(p.monthly!)} a month. Your data stays as it is when you upgrade.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <Link href="/app/settings#plan" className="inline-flex items-center rounded-[10px] px-4 min-h-10 font-semibold bg-teal text-white hover:bg-teal-dark">Upgrade to {p.name}</Link>
          <Link href="/pricing" className="inline-flex items-center rounded-[10px] px-4 min-h-10 font-semibold border border-line bg-white hover:bg-soft">Compare plans</Link>
        </div>
      </div>
    </div>
  );
}
