"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, Download, IndianRupee, LoaderCircle, RefreshCw, ScanLine, Search } from "lucide-react";
import { Button, Card, Empty, LinkButton, PageHeader, Pill, Stat, Toast, cls } from "@/components/ui";
import { download, toCSV } from "@/lib/export";
import { billTotals, money, money0 } from "@/lib/gst";
import { useStore } from "@/lib/store";
import { syncEstimate, usePlan, useZohoStatus, zohoLabel } from "@/lib/zoho-client";
import { UpgradeNote } from "@/components/UpgradeNote";
import { tx } from "@/lib/tx";

type Filter = "all" | "open" | "converted" | "lost" | "unsynced";

export default function Estimates() {
  const { state, setZoho } = useStore();
  const { status } = useZohoStatus();
  const zohoOk = usePlan().has("zoho");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const all = useMemo(() => state.bills.filter((b) => b.type === "estimate" && b.status === "final")
    .map((b) => ({ b, t: billTotals(b, state.business, state.parties), party: state.parties.find((p) => p.id === b.partyId) })), [state]);

  const month = new Date().toISOString().slice(0, 7);
  const stats = useMemo(() => {
    const thisMonth = all.filter((x) => x.b.date.startsWith(month));
    const converted = all.filter((x) => x.b.convertedTo);
    const synced = all.filter((x) => x.b.zoho && x.b.zoho.status !== "error");
    return {
      count: thisMonth.length, value: thisMonth.reduce((a, x) => a + x.t.total, 0),
      open: all.filter((x) => !x.b.convertedTo && x.b.estStatus !== "lost").reduce((a, x) => a + x.t.total, 0), openCount: all.filter((x) => !x.b.convertedTo && x.b.estStatus !== "lost").length,
      conv: all.length ? Math.round((converted.length / all.length) * 100) : 0, synced: synced.length,
    };
  }, [all, month]);

  const rows = all.filter(({ b, party }) => {
    if (filter === "open" && (b.convertedTo || b.estStatus === "lost")) return false;
    if (filter === "lost" && b.estStatus !== "lost") return false;
    if (filter === "converted" && !b.convertedTo) return false;
    if (filter === "unsynced" && b.zoho && b.zoho.status !== "error") return false;
    const s = q.trim().toLowerCase();
    return !s || b.number.toLowerCase().includes(s) || (party?.name ?? "").toLowerCase().includes(s);
  });

  async function sync(ids: string[]) {
    setBusy((x) => [...x, ...ids]);
    let ok = 0;
    for (const id of ids) {
      const bill = state.bills.find((b) => b.id === id)!;
      const z = await syncEstimate(bill, state, status);
      setZoho(id, z);
      if (z.status !== "error") ok++;
      else setToast(z.error ?? "Sync failed");
    }
    setBusy((x) => x.filter((i) => !ids.includes(i)));
    if (ok) setToast(`${ok} estimate${ok > 1 ? "s" : ""} sent to Zoho Books${status?.connected ? "" : " (demo)"}`);
  }

  const unsynced = all.filter((x) => !x.b.zoho || x.b.zoho.status === "error").map((x) => x.b.id);

  return (
    <div>
      <PageHeader title={tx("Estimates")} sub={tx("Every estimate made from a scanned parchi or by hand, with its Zoho Books sync status.")}
        actions={<>
          <Button variant="secondary" onClick={() => download("estimates.csv", toCSV([
            ["Number", "Date", "Customer", "GSTIN", "Taxable", "Total", "Status", "Lost reason", "Zoho"],
            ...rows.map(({ b, t, party }) => [b.number, b.date, party?.name, party?.gstin, t.taxable, t.total, b.convertedTo ? "Won" : b.estStatus ?? "draft", b.lostReason ?? "", zohoLabel(b.zoho).text]),
          ]), "text/csv")}><Download size={16} />{tx("Export")}</Button>
          {zohoOk ? <Button variant="secondary" disabled={!unsynced.length || busy.length > 0} onClick={() => sync(unsynced)}><RefreshCw size={16} />{tx("Sync all to Zoho ({n})", { n: unsynced.length })}</Button> : <UpgradeNote feature="zoho" compact />}
          <LinkButton href="/app/capture"><ScanLine size={16} />{tx("Scan parchi")}</LinkButton>
        </>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={tx("Estimates this month")} value={String(stats.count)} sub={money0(stats.value)} tone="teal" icon={<ClipboardList size={18} />} />
        <Stat label={tx("Open (not yet pakka)")} value={money0(stats.open)} sub={tx("{n} estimates", { n: stats.openCount })} tone="warn" icon={<IndianRupee size={18} />} />
        <Stat label={tx("Won (made pakka)")} value={`${stats.conv}%`} sub={tx("Of all estimates")} tone="ok" icon={<CheckCircle2 size={18} />} />
        <Stat label={tx("Synced to Zoho Books")} value={`${stats.synced} / ${all.length}`} sub={!zohoOk ? tx("Professional plan feature") : status?.connected ? `${tx("Organization:")} ${status.orgName}` : tx("Demo sync until Zoho is connected")} tone="navy" icon={<RefreshCw size={18} />} />
      </div>

      <Card className="mt-5">
        <div className="p-4 flex flex-wrap gap-3 border-b border-line">
          <div className="flex rounded-[10px] border border-line overflow-hidden text-sm font-semibold">
            {([["all", "All"], ["open", "Open"], ["converted", "Won"], ["lost", "Lost"], ["unsynced", "Not in Zoho"]] as [Filter, string][]).map(([v, l]) => (
              <button key={v} onClick={() => setFilter(v)} className={cls("px-4 h-10", filter === v ? "bg-navy text-white" : "hover:bg-soft")}>{tx(l)}</button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input id="est-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search number or customer")} className="field pl-9" />
          </div>
        </div>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tnum min-w-[820px]">
              <thead className="text-mute text-xs bg-soft"><tr>
                <th className="text-left p-3 font-semibold">{tx("Estimate")}</th><th className="text-left p-3 font-semibold">{tx("Customer")}</th>
                <th className="text-left p-3 font-semibold">{tx("Source")}</th><th className="text-right p-3 font-semibold">{tx("Amount")}</th>
                <th className="text-left p-3 font-semibold">{tx("Status")}</th><th className="text-left p-3 font-semibold">{tx("Zoho Books")}</th><th className="w-28" /></tr></thead>
              <tbody>
                {rows.map(({ b, t, party }) => {
                  const z = zohoLabel(b.zoho);
                  return (
                    <tr key={b.id} className="border-t border-line hover:bg-soft">
                      <td className="p-3"><Link href={`/app/bills/${b.id}`} className="font-semibold hover:underline">{b.number}</Link><p className="text-xs text-mute">{b.date}</p></td>
                      <td className="p-3">{party?.name}<p className="text-xs text-mute">{party?.gstin ?? tx("No GSTIN")}</p></td>
                      <td className="p-3 text-mute">{tx(b.docId ? "Scanned parchi" : "Typed")}</td>
                      <td className="p-3 text-right font-semibold whitespace-nowrap">{money(t.total)}</td>
                      <td className="p-3">{b.convertedTo ? <Pill tone="ok">{tx("Won · invoiced")}</Pill> : b.estStatus === "lost" ? <Pill tone="bad">{tx("Lost")}</Pill> : b.estStatus === "accepted" ? <Pill tone="ok">{tx("Accepted")}</Pill> : b.estStatus === "sent" ? <Pill tone="violet">{tx("Sent")}</Pill> : <Pill tone="gray">{tx("Draft")}</Pill>}{b.estStatus === "lost" && b.lostReason && <p className="text-xs text-mute mt-1">{tx(b.lostReason ?? "")}</p>}</td>
                      <td className="p-3"><Pill tone={z.tone}>{z.text}</Pill>{b.zoho?.status === "error" && <p className="text-xs text-bad mt-1">{b.zoho.error}</p>}</td>
                      <td className="p-2 text-right">
                        {zohoOk && <Button variant="secondary" className="min-h-9 px-3 text-sm" disabled={busy.includes(b.id)} onClick={() => sync([b.id])}>
                          {busy.includes(b.id) ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />}{b.zoho && b.zoho.status !== "error" ? "Resync" : "Sync"}
                        </Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty icon={<ClipboardList />} title={tx("No estimates here")} sub={tx("Scan a parchi to make your first estimate.")} />}
      </Card>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
