"use client";

import { useState } from "react";
import { BadgeCheck, LoaderCircle, Search } from "lucide-react";
import { Button } from "./ui";
import { lookupGstin, type GstinInfo } from "@/lib/zoho-client";
import { tx } from "@/lib/tx";

/** "Fetch details" button for a GSTIN field, plus a summary card of what the lookup returned. */
export function GstinFetch({ gstin, onResult }: { gstin: string; onResult(info: GstinInfo): void }) {
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<GstinInfo | null>(null);
  const [err, setErr] = useState("");
  return (
    <div>
      <Button type="button" variant="secondary" disabled={busy || gstin.trim().length !== 15} onClick={async () => {
        setBusy(true); setErr("");
        try { const i = await lookupGstin(gstin); setInfo(i); onResult(i); } catch (e) { setErr((e as Error).message); setInfo(null); }
        setBusy(false);
      }}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Search size={16} />}{tx("Fetch business details")}</Button>
      {err && <p className="text-bad text-sm mt-2" role="alert">{err}</p>}
      {info && (
        <div className="mt-3 rounded-xl border border-ok/30 bg-ok-50 p-3 text-sm">
          <p className="font-semibold flex items-center gap-1.5 text-ok"><BadgeCheck size={16} />{info.status || "Found"}{info.source === "demo" && <span className="text-mute font-normal"> · demo data (GST lookup not switched on)</span>}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 mt-2">
            <dt className="text-mute">Legal name</dt><dd>{info.legalName}</dd>
            <dt className="text-mute">Trade name</dt><dd>{info.tradeName}</dd>
            <dt className="text-mute">State</dt><dd>{info.stateCode} · {info.state}</dd>
            <dt className="text-mute">PAN</dt><dd>{info.pan}</dd>
            {info.address && <><dt className="text-mute">Address</dt><dd>{info.address}</dd></>}
            {info.registeredOn && <><dt className="text-mute">Registered</dt><dd>{info.registeredOn} · {info.type}</dd></>}
          </dl>
        </div>
      )}
    </div>
  );
}
