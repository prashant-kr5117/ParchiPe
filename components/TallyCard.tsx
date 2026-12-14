"use client";

import { useMemo, useState } from "react";
import { Download, Lock } from "lucide-react";
import Link from "next/link";
import { Button, Card, cls } from "./ui";
import { download, tallyExport } from "@/lib/export";
import { addDays } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { usePlan } from "@/lib/zoho-client";
import { tx } from "@/lib/tx";

type Range = "month" | "last" | "fy" | "all";

function range(r: Range, today: string): { from?: string; to?: string; label: string } {
  const [y, m] = today.split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (r === "month") return { from: `${y}-${pad(m)}-01`, to: today, label: "this-month" };
  if (r === "last") {
    const ly = m === 1 ? y - 1 : y, lm = m === 1 ? 12 : m - 1;
    return { from: `${ly}-${pad(lm)}-01`, to: addDays(`${y}-${pad(m)}-01`, -1), label: `${ly}-${pad(lm)}` };
  }
  if (r === "fy") { const fy = m >= 4 ? y : y - 1; return { from: `${fy}-04-01`, to: today, label: `FY${fy}-${String(fy + 1).slice(2)}` }; }
  return { label: "all" };
}

/** Tally import file: ledgers, sales vouchers and receipts for a date range. */
export function TallyCard() {
  const { state } = useStore();
  const ok = usePlan().has("tallyXml");
  const [r, setR] = useState<Range>("month");
  const [opt, setOpt] = useState({ masters: true, sales: true, receipts: true });
  const rg = range(r, todayISO());
  const out = useMemo(() => tallyExport(state, { ...opt, from: rg.from, to: rg.to }), [state, opt, rg.from, rg.to]);

  return (
    <Card className="p-6">
      <div className="flex items-start gap-4">
        <span className="size-12 rounded-xl grid place-items-center text-white font-bold" style={{ background: "#2B3A8C" }}>T</span>
        <div className="flex-1">
          <p className="font-bold text-lg">{tx("Tally")}</p>
          <p className="text-sm text-mute">{tx("One file for TallyPrime: customer ledgers with GSTIN, your bills as Sales vouchers, and payments as Receipts.")}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        {([["month", "This month"], ["last", "Last month"], ["fy", "This financial year"], ["all", "Everything"]] as const).map(([v, l]) => (
          <button key={v} type="button" className="chip" data-on={r === v} onClick={() => setR(v)}>{tx(l)}</button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3">
        {([["masters", "Ledgers", out.counts.ledgers], ["sales", "Sales bills", out.counts.sales], ["receipts", "Receipts", out.counts.receipts]] as const).map(([k, l, n]) => (
          <label key={k} className={cls("rounded-xl border p-3 cursor-pointer", opt[k] ? "border-teal bg-teal-50" : "border-line")}>
            <input type="checkbox" className="sr-only" checked={opt[k]} onChange={(e) => setOpt({ ...opt, [k]: e.target.checked })} />
            <p className="text-2xl font-bold tnum">{opt[k] ? n : "—"}</p><p className="text-xs text-mute">{tx(l)}</p>
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {ok ? (
          <Button onClick={() => download(`tally-${rg.label}.xml`, out.xml, "application/xml")} disabled={!out.counts.ledgers && !out.counts.sales && !out.counts.receipts}><Download size={16} />{tx("Download for Tally")}</Button>
        ) : (
          <Link href="/app/settings#plan" className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-line font-semibold"><Lock size={16} />{tx("Basic plan and above")}</Link>
        )}
      </div>
      <p className="text-xs text-mute mt-3">{tx("In TallyPrime: Gateway of Tally → Import → Masters, then Import → Transactions, and pick this file both times. Try it on a test company first.")}</p>
    </Card>
  );
}
