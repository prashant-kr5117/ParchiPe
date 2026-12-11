"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, FileText, LoaderCircle, Upload } from "lucide-react";
import { Parchi } from "@/components/Parchi";
import { Card, PageHeader, cls } from "@/components/ui";
import { compressImage } from "@/lib/export";
import { ocrRead } from "@/lib/ocr";
import { usePlan } from "@/lib/zoho-client";
import { useStore, type ReadResult } from "@/lib/store";
import type { SampleId } from "@/lib/types";

const STAGES = ["Cleaning the photo (crop, straighten, contrast)", "Reading text: Hindi and English", "Matching lines to your items", "Checking maths and GST"];

export default function Capture() {
  const router = useRouter();
  const { state, addDoc, finishReading, finishReadingWith } = useStore();
  const scan = useRef<Promise<ReadResult | null> | null>(null);
  const finishAi = useRef(finishReadingWith);
  finishAi.current = finishReadingWith;
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<{ id: string; image?: string; sample: SampleId } | null>(null);
  const [stage, setStage] = useState(0);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const [sample, setSample] = useState<SampleId>("kirana");
  const [note, setNote] = useState("");
  const { has, plan } = usePlan();
  const aiOk = has("aiReader");
  const thisMonth = new Date().toISOString().slice(0, 7);
  const used = state.docs.filter((d) => !d.starter && d.createdAt.startsWith(thisMonth)).length;
  const limit = plan.limits.parchis;
  const full = limit !== null && used >= limit;
  const fullMsg = `You have used this month's ${limit} parchis on the ${plan.name} plan. Upgrade in Settings → Plan to keep scanning.`;
  const finish = useRef(finishReading);
  finish.current = finishReading;

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const timers = STAGES.map((_, i) => setTimeout(() => setStage(i + 1), 700 * (i + 1)));
    const done = setTimeout(async () => {
      const r = scan.current ? await scan.current : null;
      scan.current = null;
      if (r && r.lines.length) finishAi.current(busy.id, r);
      else finish.current(busy.id);
      router.push(`/app/review/${busy.id}`);
    }, 700 * STAGES.length + 300);
    return () => { timers.forEach(clearTimeout); clearTimeout(done); };
  }, [busy, router]);

  async function handleFiles(files: FileList | null, source: "camera" | "upload") {
    setErr("");
    if (full) return setErr(fullMsg);
    const f = files?.[0];
    if (!f) return;
    if (f.type === "application/pdf") {
      const id = addDoc({ source, sample, name: f.name });
      setBusy({ id, sample });
      return;
    }
    if (!f.type.startsWith("image/")) return setErr("Please choose a photo (JPG or PNG) or a PDF.");
    if (f.size > 15 * 1024 * 1024) return setErr("That file is over 15 MB. Please choose a smaller photo.");
    try {
      const image = await compressImage(f);
      scan.current = readPhoto(image);
      const id = addDoc({ source, sample, image, name: f.name });
      setBusy({ id, image, sample });
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  /** Free on-device reading first; the AI reader (credits) only when the free one is unsure. */
  async function readPhoto(image: string): Promise<ReadResult | null> {
    setNote("Reading on this device (free)…");
    const local = await ocrRead(image, (p, label) => {
      if (label.startsWith("loading")) setNote("Getting the Hindi + English reader ready (first time only)…");
      else if (label.startsWith("recognizing")) setNote(`Reading on this device (free)… ${Math.round(p * 100)}%`);
    }).catch(() => null);
    if (local && !local.unsure) { setNote(""); return { ...local, by: "ocr" }; }
    if (!aiOk) { setNote(""); return local?.lines.length ? { ...local, by: "ocr" } : null; } // AI reader is a Professional feature
    setNote(local ? "Handwriting is hard to read on the phone. Asking the AI reader (can take up to a minute)…" : "Asking the AI reader (can take up to a minute)…");
    const ai = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image }) })
      .then((r) => (r.ok ? (r.json() as Promise<ReadResult>) : null)).catch(() => null);
    setNote("");
    if (ai?.lines.length) return { ...ai, by: "ai" };
    if (local?.lines.length) return { ...local, by: "ocr" }; // AI not switched on: keep what we could read
    return null;
  }

  function readSample() {
    if (full) return setErr(fullMsg);
    const id = addDoc({ source: "sample", sample, name: `sample-${sample}-parchi.jpg` });
    setBusy({ id, sample });
  }

  if (busy) {
    return (
      <div className="max-w-4xl mx-auto">
        <PageHeader title="Reading your parchi" sub="This usually takes a few seconds." />
        <Card className="p-6 grid md:grid-cols-2 gap-8 items-center">
          <div className="relative overflow-hidden rounded-xl bg-soft" style={{ ["--h" as string]: "300px" }}>
            {busy.image ? <img src={busy.image} alt="Your uploaded parchi" className="w-full max-h-[420px] object-contain" /> : <Parchi sample={busy.sample} className="w-full h-auto" />}
            <div className="scan-line absolute left-0 right-0 top-0 h-1 bg-teal shadow-[0_0_24px_6px_rgba(31,143,153,0.5)]" />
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

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader title="Scan a parchi" sub={`Take a photo or upload one. Handwritten or printed, Hindi or English.${limit !== null ? ` ${used} of ${limit} parchis used this month (${plan.name} plan).` : ""}`} />
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <Card className="p-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files, "upload"); }}
            className={cls("rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-colors", drag ? "border-teal bg-teal-50" : "border-line bg-soft")}
          >
            <span className="mx-auto size-16 rounded-2xl bg-teal text-white grid place-items-center"><Camera size={30} /></span>
            <p className="mt-4 text-xl font-bold">Photo lo, bill pao</p>
            <p className="text-mute mt-1">Drop a photo or PDF here, or use the buttons.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button onClick={() => camRef.current?.click()} className="inline-flex items-center gap-2 px-5 h-12 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark"><Camera size={18} />Take photo</button>
              <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 px-5 h-12 rounded-xl border border-line bg-white font-semibold hover:bg-soft"><Upload size={18} />Upload file</button>
            </div>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => handleFiles(e.target.files, "camera")} />
            <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => handleFiles(e.target.files, "upload")} />
            {err && <p className="text-bad text-sm mt-4" role="alert">{err}</p>}
          </div>
          <ul className="mt-5 grid sm:grid-cols-3 gap-3 text-sm text-mute">
            <li className="flex gap-2"><Check size={16} className="text-teal shrink-0 mt-0.5" />Keep the whole parchi in the frame</li>
            <li className="flex gap-2"><Check size={16} className="text-teal shrink-0 mt-0.5" />Good light, no shadow on the text</li>
            <li className="flex gap-2"><Check size={16} className="text-teal shrink-0 mt-0.5" />Many pages? Upload them as one PDF</li>
          </ul>
        </Card>

        <Card className="p-6">
          <p className="font-bold">No parchi at hand?</p>
          <p className="text-sm text-mute mt-1">Try a sample parchi to see how reading and matching work.</p>
          <div className="grid grid-cols-2 gap-3 mt-4">
            {(["kirana", "fmcg"] as SampleId[]).map((s) => (
              <button key={s} onClick={() => setSample(s)} className={cls("rounded-xl border-2 p-2 text-left", sample === s ? "border-teal bg-teal-50" : "border-line hover:bg-soft")}>
                <Parchi sample={s} className="w-full h-auto" />
                <p className="text-sm font-semibold mt-2 px-1">{s === "kirana" ? "Hindi kirana parchi" : "English FMCG parchi"}</p>
              </button>
            ))}
          </div>
          <button onClick={readSample} className="mt-4 w-full inline-flex items-center justify-center gap-2 h-12 rounded-xl bg-navy text-white font-semibold hover:bg-navy-2"><FileText size={18} />Read this sample</button>
        </Card>
      </div>
    </div>
  );
}
