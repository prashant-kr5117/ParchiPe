import type { DocLine, Item, MatchStatus, Unit } from "./types";

/**
 * Item matching, run on every line the reader extracts.
 * Order: learned alias → name similarity (English or Hindi) → size and unit checks → price check.
 * A name match alone is never "exact": size, unit and price must agree too.
 */

const DEV: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ट": "t", "ठ": "th",
  "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n", "प": "p", "फ": "ph",
  "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h",
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "n", "ँ": "n",
  "्": "", "़": "", "ॉ": "o", "ृ": "ri", "ः": "h",
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

const CONSONANTS = new Set("कखगघचछजझटठडढणतथदधनपफबभमयरलवशषसह");
const SIGNS = new Set("ािीुूेैोौ्ॉृ");

/** Rough Hindi→Latin transliteration, good enough for fuzzy comparison. */
export function translit(s: string) {
  let out = "";
  const chars = [...s];
  chars.forEach((c, i) => {
    const m = DEV[c];
    if (m === undefined) { out += c; return; }
    out += m;
    const next = chars[i + 1];
    if (CONSONANTS.has(c) && next && !SIGNS.has(next) && next !== "ं" && next !== "़" && /[ऀ-ॿ]/.test(next)) out += "a";
  });
  return out;
}

const UNIT_WORDS: [RegExp, string][] = [
  [/(कि\.?\s?ग्रा\.?|किलो|kilo|kgs?)/gi, " kg "],
  [/(ग्राम|gms?|grams?)/gi, " g "],
  [/(लीटर|ली\.?|ltrs?|litres?|liters?)/gi, " l "],
  [/(मि\.?\s?ली\.?|ml)/gi, " ml "],
];

export function normalize(s: string) {
  let v = s;
  for (const [re, rep] of UNIT_WORDS) v = v.replace(re, rep);
  v = translit(v).toLowerCase();
  v = v.replace(/(\d)\s+(kg|g|l|ml)\b/g, "$1$2").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  // common spelling variants
  return v.replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/ph/g, "f");
}

/** Size such as 5kg, 250g, 1l from a normalized string, in base units (g or ml). */
export function size(s: string): { value: number; base: "g" | "ml" } | undefined {
  const m = s.match(/(\d+(?:\.\d+)?)(kg|g|l|ml)\b/);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return m[2] === "kg" ? { value: n * 1000, base: "g" } : m[2] === "g" ? { value: n, base: "g" } : m[2] === "l" ? { value: n * 1000, base: "ml" } : { value: n, base: "ml" };
}

function bigrams(s: string) {
  const t = s.replace(/\d+(kg|g|l|ml)\b/g, "").replace(/\s/g, "");
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

/** Dice similarity on character bigrams, 0..1. */
export function similarity(a: string, b: string) {
  const A = bigrams(a), B = bigrams(b);
  if (!A.length || !B.length) return 0;
  const counts = new Map<string, number>();
  A.forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1));
  let hit = 0;
  B.forEach((g) => { const c = counts.get(g) ?? 0; if (c > 0) { hit++; counts.set(g, c - 1); } });
  return (2 * hit) / (A.length + B.length);
}

/** Best similarity of one word set against another: rewards when all words of the shorter side appear. */
function score(raw: string, cand: string) {
  const whole = similarity(raw, cand);
  const rw = raw.split(" ").filter((w) => w.length > 2 && !/\d/.test(w));
  const cw = cand.split(" ").filter((w) => w.length > 2 && !/\d/.test(w));
  if (!rw.length || !cw.length) return whole;
  const per = rw.map((w) => Math.max(...cw.map((c) => similarity(w, c))));
  const wordAvg = per.reduce((s, x) => s + x, 0) / per.length;
  return Math.max(whole, wordAvg * 0.95);
}

export interface MatchResult {
  itemId?: string;
  status: MatchStatus;
  reasons: string[];
  candidates: { itemId: string; score: number }[];
}

const PACK_UNITS: Unit[] = ["BOX", "BAG", "DOZ"];

export function matchLine(raw: string, unit: Unit, rate: number, items: Item[]): MatchResult {
  const n = normalize(raw);
  const rawSize = size(n);

  // 1. learned alias: a person already confirmed this exact text
  const alias = items.find((it) => it.aliases.some((a) => normalize(a) === n));

  const scored = items
    .map((it) => {
      const names = [it.name, it.nameHi ?? "", ...it.aliases].filter(Boolean).map(normalize);
      return { itemId: it.id, score: Math.max(...names.map((c) => score(n, c))) };
    })
    .sort((a, b) => b.score - a.score);

  const best = alias ? { itemId: alias.id, score: 1 } : scored[0];
  const candidates = scored.slice(0, 4);
  if (!best || best.score < 0.45) {
    return { status: "unmatched", reasons: ["No item in your list looks like this. Map it or add a new item."], candidates };
  }

  const item = items.find((i) => i.id === best.itemId)!;
  const reasons: string[] = [];
  let ok = true;

  if (alias) reasons.push("Matched from a correction you saved before");
  else reasons.push(`Name ${Math.round(best.score * 100)}% similar`);
  if (best.score < 0.8 && !alias) ok = false;

  const itemSize = size(normalize(item.name));
  if (rawSize && itemSize) {
    if (rawSize.base === itemSize.base && rawSize.value === itemSize.value) reasons.push("Size matches");
    else { ok = false; reasons.push("Size differs from the item"); }
  } else if (itemSize && !rawSize) {
    ok = false; reasons.push("Size not written on the parchi");
  }

  if (unit !== item.unit) {
    ok = false;
    reasons.push(PACK_UNITS.includes(unit) ? `${unit} written, item is sold in ${item.unit}` : `Unit ${unit} vs ${item.unit}`);
  }

  const diff = Math.round((rate - item.rate) * 100) / 100;
  if (Math.abs(diff) > Math.max(1, item.rate * 0.01)) {
    ok = false;
    reasons.push(`Price ₹${Math.abs(diff)} ${diff > 0 ? "higher" : "lower"} than your list`);
  } else reasons.push("Price matches your list");

  return { itemId: item.id, status: ok ? "exact" : "possible", reasons, candidates };
}

export function rematch(line: DocLine, items: Item[]): DocLine {
  const r = matchLine(line.raw, line.unit, line.rate, items);
  return { ...line, itemId: r.itemId, status: r.status, reasons: r.reasons };
}
