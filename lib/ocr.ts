"use client";

/**
 * Free text recognition that runs on the shopkeeper's own phone or laptop (Tesseract, Hindi + English).
 * No server and no AI credits. Good on printed and neat parchis; messy handwriting comes back "unsure",
 * and the capture page then asks the AI reader instead.
 */

import type { ReadResult } from "./store";
import type { Unit } from "./types";

type Line = ReadResult["lines"][number];
export interface OcrResult extends ReadResult { pageConfidence: number; unsure: boolean; text: string }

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

/* ---------- turning recognised lines into items ---------- */

const DEV_DIGITS: Record<string, string> = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(kg|kgs|kilo|किलो|कि\.?ग्रा\.?|किग्रा)$/i, "KG"],
  [/^(l|ltr|ltrs|litre|liter|लीटर|ली\.?)$/i, "LTR"],
  [/^(bag|bags|bori|बोरी|बैग)$/i, "BAG"],
  [/^(box|boxes|ctn|carton|peti|डिब्बा|पेटी)$/i, "BOX"],
  [/^(pkt|pkts|packet|packets|pack|पैकेट|पाकेट)$/i, "PKT"],
  [/^(doz|dozen|dz|दर्जन)$/i, "DOZ"],
  [/^(ton|tons|टन)$/i, "TON"],
  [/^(m|mtr|mtrs|meter|metre|meters|मीटर)$/i, "MTR"],
  [/^(ft|feet|foot|फुट|फीट)$/i, "FT"],
  [/^(set|sets|सेट)$/i, "SET"],
  [/^(roll|rolls|coil|बंडल|रोल)$/i, "ROLL"],
  [/^(pc|pcs|nos|no|piece|pieces|पीस|नग)$/i, "PCS"],
];
const unitOf = (w?: string): Unit | undefined => (w ? UNIT_WORDS.find(([re]) => re.test(w.replace(/[.,:]+$/, "")))?.[1] : undefined);

const SKIP = /(total|grand|g\.?\s?total|sub\s?total|कुल|टोटल|जोड़|date|दिनांक|tarikh|signature|हस्ताक्षर|mob|mobile|phone|ph\.|gstin|invoice|bill\s?no|thank)/i;
const PARTY = /^(m\/s\.?|to|name|party|customer|नाम|श्री|श्रीमान|मै\.?)\s*[:.\-]?\s*(.{2,})$/i;
const HAS_LETTER = /[A-Za-zऀ-ॿ]{2,}/;

function clean(s: string) {
  return s
    .replace(/[०-९]/g, (d) => DEV_DIGITS[d])
    .replace(/[×✕✖]/g, "x")
    .replace(/(\d),(\d{3})/g, "$1$2")
    .replace(/₹|rs\.?|रु\.?/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseLine(text: string, conf: number): Line | null {
  let s = clean(text);
  if (s.length < 3 || !HAS_LETTER.test(s) || SKIP.test(s)) return null;
  s = s.replace(/^\s*\d{1,2}\s*[.)\-:]\s+/, ""); // list numbers like "1." or "2)"
  s = s.replace(/\s*=\s*[\d.]+\s*\/?-?\s*$/, ""); // line amount like "= 2450/-"

  let qty = 1, rate = 0, unit: Unit = "PCS", name = s, found = false;

  // "10 bag x 245", "2 kg @ 44", "5*120"
  const m = s.match(/(\d+(?:\.\d+)?)\s*([A-Za-zऀ-ॿ.]+)?\s*(?:x|@|\*|\/)\s*(\d+(?:\.\d+)?)\s*\/?-?\s*$/i);
  if (m && m.index !== undefined) {
    qty = +m[1]; rate = +m[3];
    unit = unitOf(m[2]) ?? "PCS";
    name = s.slice(0, m.index);
    found = true;
  } else {
    // otherwise: last number is the rate, the one before it the quantity
    const nums = [...s.matchAll(/(\d+(?:\.\d+)?)\s*([A-Za-zऀ-ॿ.]+)?/g)];
    if (nums.length >= 2) {
      const q = nums[nums.length - 2], r = nums[nums.length - 1];
      qty = +q[1]; rate = +r[1];
      unit = unitOf(q[2]) ?? "PCS";
      name = s.slice(0, q.index);
      found = true;
    } else if (nums.length === 1) {
      qty = +nums[0][1];
      unit = unitOf(nums[0][2]) ?? "PCS";
      name = s.slice(0, nums[0].index);
    }
  }
  name = name.replace(/[\s\-–:,.=]+$/, "").trim();
  if (!HAS_LETTER.test(name) || qty <= 0) return null;

  let confidence = Math.max(0, Math.min(1, conf));
  if (!found) confidence *= 0.6; // no rate written, or we could not see it
  return { raw: name, qty, unit, rate, confidence: Math.round(confidence * 100) / 100 };
}

export function parse(rawLines: { text: string; conf: number }[], pageConfidence: number, text = ""): OcrResult {
  let party: string | undefined;
  const lines: Line[] = [];
  for (const l of rawLines) {
    const c = clean(l.text);
    const pm = !party && lines.length === 0 ? c.match(PARTY) : null;
    if (pm) { party = pm[2].trim(); continue; }
    const p = parseLine(l.text, l.conf);
    if (p) lines.push(p);
  }
  const avg = lines.length ? lines.reduce((a, l) => a + l.confidence, 0) / lines.length : 0;
  const noRate = lines.filter((l) => !l.rate).length;
  // hand over to AI when the page is hard to read or most lines have no rate
  const unsure = lines.length === 0 || pageConfidence < 65 || avg < 0.6 || noRate / lines.length > 0.4;
  return { party, lines, pageConfidence, unsure, text };
}
