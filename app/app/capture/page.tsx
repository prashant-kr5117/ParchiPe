"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Camera, Check, FileText, ImagePlus, LoaderCircle, Plus, Receipt, ScanLine, Upload, X } from "lucide-react";
import { Parchi } from "@/components/Parchi";
import { Card, Field, cls } from "@/components/ui";
import { compressImage } from "@/lib/export";
import { ocrRead } from "@/lib/ocr";
import { usePlan } from "@/lib/zoho-client";
import { useStore, type ReadResult } from "@/lib/store";
import type { BillType, SampleId } from "@/lib/types";

const STAGES = ["Cleaning the photo", "Reading the writing (Hindi + English)", "Matching lines to your items", "Checking quantities and rates"];
const MAX_PAGES = 6;

export default function CapturePage() {
  return <Suspense><Capture /></Suspense>;
}

function Capture() {
  const router = useRouter();
  const params = useSearchParams();
  const { state, addDoc, finishReading, finishReadingWith } = useStore();
  const hi = state.lang === "hi";
  const scan = useRef<Promise<ReadResult | null> | null>(null);
  const finishAi = useRef(finishReadingWith);
  finishAi.current = finishReadingWith;
  const finish = useRef(finishReading);
  finish.current = finishReading;
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [busy, setBusy] = useState<{ id: string; image?: string; sample: SampleId; pages: number } | null>(null);
  const [stage, setStage] = useState(0);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const [sample, setSample] = useState<SampleId>("kirana");
  const [note, setNote] = useState("");
  const [intent, setIntent] = useState<BillType>(params.get("type") === "invoice" ? "invoice" : "estimate");
  const [partyId, setPartyId] = useState(params.get("party") ?? "");
  const [server, setServer] = useState<{ configured: boolean } | null>(null);
  const { has, plan } = usePlan();
  const aiOk = has("aiReader");
  const thisMonth = new Date().toISOString().slice(0, 7);
  const used = state.docs.filter((d) => !d.starter && d.createdAt.startsWith(thisMonth)).length;
  const limit = plan.limits.parchis;
  const full = limit !== null && used >= limit;
  const fullMsg = `You have used this month's ${limit} parchis on the ${plan.name} plan. Upgrade in Settings → Plan to keep scanning.`;

  useEffect(() => { fetch("/api/scan").then((r) => r.json()).then(setServer).catch(() => setServer({ configured: false })); }, []);

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const timers = STAGES.map((_, i) => setTimeout(() => setStage((s) => Math.max(s, i + 1)), 900 * (i + 1)));
    let alive = true;
    (async () => {
      const [r] = await Promise.all([scan.current ?? Promise.resolve(null), new Promise((ok) => setTimeout(ok, 900 * STAGES.length + 200))]);
      if (!alive) return;
      scan.current = null;
      if (r && r.lines.length) finishAi.current(busy.id, r);
      else finish.current(busy.id);
      router.push(`/app/review/${busy.id}`);
    })();
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [busy, router]);

  async function addFiles(files: FileList | null) {
    setErr("");
    if (full) return setErr(fullMsg);
    const list = [...(files ?? [])];
    if (!list.length) return;
    if (list.some((f) => f.type === "application/pdf")) {
      const id = addDoc({ source: "upload", sample, name: list[0].name, partyId: partyId || undefined, intent });
      setBusy({ id, sample, pages: 1 });
      return;
    }
    const next: string[] = [];
    for (const f of list) {
      if (!f.type.startsWith("image/")) { setErr("Please choose photos (JPG or PNG) or a PDF."); continue; }
      if (f.size > 15 * 1024 * 1024) { setErr("A photo is over 15 MB. Please choose a smaller one."); continue; }
      try { next.push(await compressImage(f)); } catch (e) { setErr((e as Error).message); }
    }
    setPages((p) => [...p, ...next].slice(0, MAX_PAGES));
    if (fileRef.current) fileRef.current.value = "";
    if (camRef.current) camRef.current.value = "";
  }

  function readPages() {
    if (!pages.length) return;
    if (full) return setErr(fullMsg);
    scan.current = readAll(pages);
    const id = addDoc({ source: "camera", sample, image: pages[0], name: pages.length > 1 ? `parchi-${pages.length}-pages.jpg` : "parchi.jpg", partyId: partyId || undefined, intent, pages: pages.length });
    setBusy({ id, image: pages[0], sample, pages: pages.length });
    setPages([]);
  }

  async function readAll(imgs: string[]): Promise<ReadResult | null> {
    const out: ReadResult = { lines: [] };
    for (let i = 0; i < imgs.length; i++) {
      const r = await readPhoto(imgs[i], imgs.length > 1 ? ` (page ${i + 1} of ${imgs.length})` : "");
      if (!r) continue;
      out.by = out.by ?? r.by;
      out.party = out.party ?? r.party;
      out.lines.push(...r.lines);
    }
    return out.lines.length ? out : null;
  }

  /** AI reader first when it is switched on for this shop (fast, best on handwriting); free on-phone reader otherwise. */
  async function readPhoto(image: string, page: string): Promise<ReadResult | null> {
    const viaAi = async () => {
      setNote(`Reading with AI${page}…`);
      const ai = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image }) })
        .then((r) => (r.ok ? (r.json() as Promise<ReadResult>) : null)).catch(() => null);
      return ai?.lines.length ? { ...ai, by: "ai" as const } : null;
    };
    const onPhone = async () => {
      setNote(`Reading on this phone (free)${page}…`);
      return ocrRead(image, (p, label) => {
        if (label.startsWith("loading")) setNote("Getting the Hindi + English reader ready (first time only)…");
        else if (label.startsWith("recognizing")) setNote(`Reading on this phone (free)${page}… ${Math.round(p * 100)}%`);
      }).catch(() => null);
    };
    const aiOn = aiOk && server?.configured;
    if (aiOn) {
      const ai = await viaAi();
      if (ai) { setNote(""); return ai; }
    }
    const local = await onPhone();
    setNote("");
    return local?.lines.length ? { ...local, by: "ocr" } : null;
  }

  function readSample() {
    if (full) return setErr(fullMsg);
    const id = addDoc({ source: "sample", sample, name: `sample-${sample}-parchi.jpg`, partyId: partyId || undefined, intent });
    setBusy({ id, sample, pages: 1 });
  }

  if (busy) {
    return (
      <div className="max-w-4xl mx-auto">
        <h1 className="text-[24px] sm:text-[30px] font-bold tracking-tight">{hi ? "पर्ची पढ़ रहे हैं" : "Reading your parchi"}</h1>
        <p className="text-mute mt-1 mb-5">{busy.pages > 1 ? `${busy.pages} pages. ` : ""}{hi ? "कुछ सेकंड लगेंगे।" : "This takes a few seconds."}</p>
        <Card className="p-5 sm:p-6 grid md:grid-cols-2 gap-6 sm:gap-8 items-center">
          <div className="relative overflow-hidden rounded-2xl bg-soft" style={{ ["--h" as string]: "300px" }}>
            {busy.image ? <img src={busy.image} alt="Your parchi" className="w-full max-h-[420px] object-contain" /> : <Parchi sample={busy.sample} className="w-full h-auto" />}
            <div className="scan-line absolute left-0 right-0 top-0 h-1 bg-teal shadow-[0_0_24px_6px_rgba(14,147,132,0.5)]" />
          </div>
          <ol className="space-y-4">
            {STAGES.map((s, i) => (
              <li key={s} className="flex items-center gap-3">
                <span className={cls("size-8 rounded-full grid place-items-center shrink-0", stage > i ? "bg-ok text-white" : stage === i ? "bg-teal-50 text-teal" : "bg-soft text-mute")}>
                  {stage > i ? <Check size={16} /> : stage === i ? <LoaderCircle size={16} className="animate-spin" /> : i + 1}
                </span>
                <span className={cls("font-medium", stage < i && "text-mute")}>{s}</span>
              </li>
            ))}
            {note && <li className="text-sm text-teal-dark font-medium pt-2 flex items-center gap-2"><LoaderCircle size={14} className="animate-spin" />{note}</li>}
            {!busy.image && <li className="text-xs text-mute pt-2">Sample parchi: lines come from the sample. Matching against your item list is real.</li>}
          </ol>
        </Card>
      </div>
    );
  }

  const customers = state.parties.filter((p) => p.type === "customer");

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-[24px] sm:text-[30px] font-bold tracking-tight">{hi ? "पर्ची स्कैन करें" : "Scan a parchi"}</h1>
      <p className="text-mute mt-1 mb-5">{hi ? "फ़ोटो लें या अपलोड करें। हाथ से लिखी या छपी।" : "Handwritten or printed, Hindi or English."}{limit !== null ? ` ${used} of ${limit} parchis used this month.` : ""}</p>

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 sm:gap-6">
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label={hi ? "क्या बनाना है?" : "What do you want to make?"}>
                <div className="grid grid-cols-2 gap-2">
                  {([["estimate", hi ? "एस्टिमेट" : "Estimate", FileText], ["invoice", hi ? "पक्का बिल" : "Tax invoice", Receipt]] as const).map(([v, label, Icon]) => (
                    <button key={v} type="button" onClick={() => setIntent(v)} className={cls("h-12 rounded-xl border-2 font-semibold flex items-center justify-center gap-2", intent === v ? "border-teal bg-teal-50 text-teal-dark" : "border-line hover:bg-soft")}><Icon size={17} />{label}</button>
                  ))}
                </div>
              </Field>
              <Field label={hi ? "ग्राहक (वैकल्पिक)" : "Customer (optional)"} hint={hi ? "खाली छोड़ें तो पर्ची से पढ़ लेंगे" : "Leave empty and we read it from the parchi"}>
                <select id="cap-party" className="field h-12" value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                  <option value="">Read from parchi</option>
                  {customers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
            </div>
          </Card>

          <Card className="p-4 sm:p-6">
            {pages.length === 0 ? (
              <div
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
                className={cls("rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-colors", drag ? "border-teal bg-teal-50" : "border-line bg-soft")}
              >
                <span className="mx-auto size-16 rounded-2xl bg-teal text-white grid place-items-center"><Camera size={30} /></span>
                <p className="mt-4 text-xl font-bold">{hi ? "फ़ोटो लो, बिल पाओ" : "Photo lo, bill pao"}</p>
                <p className="text-mute mt-1 text-[15px]">{hi ? "कई पन्ने? एक-एक करके जोड़ें।" : "Many pages? Add them one by one, up to 6."}</p>
                <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
                  <button onClick={() => camRef.current?.click()} className="inline-flex items-center justify-center gap-2 px-6 h-13 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark text-[16px]"><Camera size={20} />{hi ? "फ़ोटो लें" : "Take photo"}</button>
                  <button onClick={() => fileRef.current?.click()} className="inline-flex items-center justify-center gap-2 px-6 h-13 rounded-xl border border-line bg-white font-semibold hover:bg-soft"><Upload size={18} />{hi ? "गैलरी से" : "From gallery"}</button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <p className="font-bold">{pages.length} {pages.length === 1 ? "page" : "pages"} ready</p>
                  <button onClick={() => setPages([])} className="text-sm font-semibold text-mute hover:text-bad">Clear</button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-3">
                  {pages.map((p, i) => (
                    <div key={i} className="relative aspect-[3/4] rounded-xl overflow-hidden border border-line bg-soft">
                      <img src={p} alt={`Page ${i + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute left-1.5 top-1.5 text-[11px] font-bold bg-navy/80 text-white rounded-md px-1.5">{i + 1}</span>
                      <button onClick={() => setPages((ps) => ps.filter((_, j) => j !== i))} className="absolute right-1 top-1 size-7 rounded-full bg-white/90 grid place-items-center" aria-label={`Remove page ${i + 1}`}><X size={14} /></button>
                    </div>
                  ))}
                  {pages.length < MAX_PAGES && (
                    <button onClick={() => camRef.current?.click()} className="aspect-[3/4] rounded-xl border-2 border-dashed border-line grid place-items-center text-mute hover:bg-soft hover:text-ink">
                      <span className="flex flex-col items-center gap-1 text-sm font-semibold"><Plus size={22} />Add page</span>
                    </button>
                  )}
                </div>
                <div className="flex gap-2 mt-4">
                  <button onClick={() => fileRef.current?.click()} className="h-12 px-4 rounded-xl border border-line font-semibold hover:bg-soft inline-flex items-center gap-2"><ImagePlus size={18} />Gallery</button>
                  <button onClick={readPages} className="flex-1 h-12 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark inline-flex items-center justify-center gap-2"><ScanLine size={19} />Read {pages.length > 1 ? `${pages.length} pages` : "parchi"}</button>
                </div>
              </div>
            )}
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => addFiles(e.target.files)} />
            <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => addFiles(e.target.files)} />
            {err && <p className="text-bad text-sm mt-4" role="alert">{err}</p>}
            <ul className="mt-5 grid sm:grid-cols-3 gap-3 text-sm text-mute">
              <li className="flex gap-2"><Check size={16} className="text-teal shrink-0 mt-0.5" />Whole parchi in the frame</li>
              <li className="flex gap-2"><Check size={16} className="text-teal shrink-0 mt-0.5" />Good light, no shadow</li>
              <li className="flex gap-2"><Check size={16} className="text-teal shrink-0 mt-0.5" />{server?.configured && aiOk ? "AI reader is on: best for handwriting" : "Reads on your phone for free"}</li>
            </ul>
          </Card>
        </div>

        <Card className="p-5 sm:p-6 h-fit">
          <p className="font-bold">{hi ? "पर्ची नहीं है?" : "No parchi at hand?"}</p>
          <p className="text-sm text-mute mt-1">Try a sample parchi to see how reading and matching work.</p>
          <div className="grid grid-cols-2 gap-3 mt-4">
            {(["kirana", "fmcg"] as SampleId[]).map((s) => (
              <button key={s} onClick={() => setSample(s)} className={cls("rounded-xl border-2 p-2 text-left", sample === s ? "border-teal bg-teal-50" : "border-line hover:bg-soft")}>
                <Parchi sample={s} className="w-full h-auto" />
                <p className="text-sm font-semibold mt-2 px-1">{s === "kirana" ? "Hindi parchi" : "English parchi"}</p>
              </button>
            ))}
          </div>
          <button onClick={readSample} className="mt-4 w-full inline-flex items-center justify-center gap-2 h-12 rounded-xl bg-navy text-white font-semibold hover:bg-navy-2"><FileText size={18} />Read this sample</button>
        </Card>
      </div>
    </div>
  );
}
