"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Camera, FileText, Search, Trash2, Upload } from "lucide-react";
import { Card, Empty, LinkButton, MatchBadge, PageHeader, Pill, cls } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { DocStatus } from "@/lib/types";
import { tx } from "@/lib/tx";

const TABS: { v: "all" | DocStatus; label: string }[] = [
  { v: "all", label: "All" }, { v: "review", label: "Awaiting review" }, { v: "billed", label: "Billed" }, { v: "processing", label: "Reading" },
];

export default function DocumentsPage() {
  return <Suspense><Documents /></Suspense>;
}

function Documents() {
  const { state, deleteDoc } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const status = (params.get("status") as DocStatus | null) ?? "all";
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.docs
      .filter((d) => status === "all" || d.status === status)
      .map((d) => ({ d, party: state.parties.find((p) => p.id === d.partyId), bill: state.bills.find((b) => b.id === d.billId) }))
      .filter(({ d, party, bill }) => !s || d.name.toLowerCase().includes(s) || party?.name.toLowerCase().includes(s) || bill?.number.toLowerCase().includes(s));
  }, [state, status, q]);

  return (
    <div>
      <PageHeader title={tx("Documents")} sub={tx("Every parchi you scanned, with its bill. Originals are always kept.")} actions={<LinkButton href="/app/capture"><Camera size={16} />{tx("Scan parchi")}</LinkButton>} />
      <Card>
        <div className="p-4 flex flex-wrap gap-3 border-b border-line">
          <div className="flex rounded-[10px] border border-line overflow-x-auto text-sm font-semibold">
            {TABS.map((tab) => {
              const n = tab.v === "all" ? state.docs.length : state.docs.filter((d) => d.status === tab.v).length;
              return <button key={tab.v} onClick={() => router.replace(tab.v === "all" ? "/app/documents" : `/app/documents?status=${tab.v}`)}
                className={cls("px-4 h-10 whitespace-nowrap", status === tab.v ? "bg-navy text-white" : "hover:bg-soft")}>{tx(tab.label)} <span className="opacity-70">{n}</span></button>;
            })}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input id="docs-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search file, party or bill number")} className="field pl-9" />
          </div>
        </div>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map(({ d, party, bill }) => {
              const worst = d.lines.some((l) => l.status === "unmatched") ? "unmatched" : d.lines.some((l) => l.status === "possible") ? "possible" : "exact";
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-4 p-4 hover:bg-soft">
                  <span className="size-12 rounded-xl bg-paper border border-line overflow-hidden grid place-items-center text-mute shrink-0">
                    {d.image ? <img src={d.image} alt="" className="w-full h-full object-cover" /> : <FileText size={20} />}
                  </span>
                  <div className="flex-1 min-w-[180px]">
                    <Link href={d.status === "billed" && bill ? `/app/bills/${bill.id}` : `/app/review/${d.id}`} className="font-semibold hover:underline">{party?.name ?? d.partyHint ?? d.name}</Link>
                    <p className="text-xs text-mute flex items-center gap-1.5 mt-0.5">
                      {d.source === "camera" ? <Camera size={12} /> : <Upload size={12} />}{d.name} · {new Date(d.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {d.status === "review" && <><MatchBadge status={worst} /><Pill tone="warn">{tx("Awaiting review")}</Pill></>}
                    {d.status === "billed" && <Pill tone="ok">{tx("Billed")}{bill ? ` · ${bill.number}` : ""}</Pill>}
                    {d.status === "processing" && <Pill tone="gray">{tx("Reading")}</Pill>}
                    {d.status !== "billed"
                      ? <LinkButton href={`/app/review/${d.id}`} variant="secondary">{tx("Review")}</LinkButton>
                      : bill && <LinkButton href={`/app/bills/${bill.id}`} variant="secondary">{tx("Open bill")}</LinkButton>}
                    {d.status !== "billed" && <button onClick={() => { if (window.confirm("Delete this document? This cannot be undone.")) deleteDoc(d.id); }} className="size-10 grid place-items-center rounded-lg text-mute hover:text-bad hover:bg-white" aria-label={tx("Delete document")}><Trash2 size={16} /></button>}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <Empty icon={<FileText />} title={tx("No documents here")} sub={tx("Scan a parchi to get started.")} action={<LinkButton href="/app/capture">{tx("Scan parchi")}</LinkButton>} />}
      </Card>
    </div>
  );
}
