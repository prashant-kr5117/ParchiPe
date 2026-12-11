import type { SampleId, Unit } from "./types";

/**
 * Sample parchis used by the demo reader.
 * In production, these lines come from the AI extraction service (photo → JSON).
 */
export interface SampleLine {
  raw: string;
  qty: number;
  unit: Unit;
  rate: number;
  confidence: number;
}

export interface Sample {
  id: SampleId;
  title: string;
  party: string;
  date: string;
  lang: "hi" | "en";
  lines: SampleLine[];
}

export const SAMPLES: Record<SampleId, Sample> = {
  kirana: {
    id: "kirana",
    title: "Hindi parchi · 7 lines",
    party: "राम जनरल स्टोर",
    date: "10/12/26",
    lang: "hi",
    lines: [
      { raw: "आशीर्वाद आटा 5 कि.ग्रा.", qty: 20, unit: "PCS", rate: 268, confidence: 0.93 },
      { raw: "फॉर्च्यून तेल 1 ली", qty: 24, unit: "PCS", rate: 142, confidence: 0.88 },
      { raw: "पारले जी 250 ग्राम", qty: 100, unit: "PCS", rate: 24, confidence: 0.96 },
      { raw: "टाटा नमक 1 कि.ग्रा.", qty: 50, unit: "PCS", rate: 28, confidence: 0.95 },
      { raw: "सर्फ एक्सेल 1 किलो", qty: 3, unit: "BOX", rate: 1850, confidence: 0.81 },
      { raw: "गोवर्धन घी 1 लीटर", qty: 12, unit: "PCS", rate: 610, confidence: 0.9 },
      { raw: "चीनी 50 किलो बोरी", qty: 2, unit: "BAG", rate: 2150, confidence: 0.72 },
    ],
  },
  fmcg: {
    id: "fmcg",
    title: "English parchi · 6 lines",
    party: "Gupta Provision Store",
    date: "10/12/26",
    lang: "en",
    lines: [
      { raw: "Tata Tea Gold 500g", qty: 10, unit: "PCS", rate: 285, confidence: 0.94 },
      { raw: "Colgate Strong Teeth 200g", qty: 24, unit: "PCS", rate: 118, confidence: 0.91 },
      { raw: "Maggi 12 pack", qty: 6, unit: "PKT", rate: 168, confidence: 0.86 },
      { raw: "Dettol soap 125g", qty: 48, unit: "PCS", rate: 50, confidence: 0.89 },
      { raw: "Haldi 200g", qty: 20, unit: "PCS", rate: 62, confidence: 0.78 },
      { raw: "Basmati rice 25kg", qty: 2, unit: "BAG", rate: 2400, confidence: 0.83 },
    ],
  },
};
