"use client";

/**
 * Free text recognition that runs on the shopkeeper's own phone or laptop (Tesseract, Hindi + English).
 * No server and no AI credits. Good on printed and neat parchis; messy handwriting comes back "unsure",
 * and the capture page then asks the AI reader instead.
 */

import { parse, type OcrResult } from "./parchi-text";

export { parse, parseLine, type OcrResult } from "./parchi-text";


type TWorker = Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>>;
let workerP: Promise<TWorker> | null = null;
let progressCb: ((p: number, label: string) => void) | null = null;

function worker() {
  if (!workerP) {
    workerP = (async () => {
      const T = await import("tesseract.js");
      const w = await T.createWorker(["eng", "hin"], 1, {
        logger: (m) => progressCb?.(m.progress, m.status),
      });
      // 6 = one block of text: suits a list of lines on a slip
      await w.setParameters({ tessedit_pageseg_mode: "6" as never, preserve_interword_spaces: "1" });
      return w;
    })();
    workerP.catch(() => { workerP = null; });
  }
  return workerP;
}

export async function ocrRead(image: string, onProgress?: (p: number, label: string) => void): Promise<OcrResult> {
  progressCb = onProgress ?? null;
  const w = await worker();
  const { data } = await w.recognize(image, {}, { text: true, blocks: true });
  progressCb = null;
  const raw = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => ({ text: l.text.trim(), conf: l.confidence / 100 }));
  return parse(raw, data.confidence, data.text);
}

