import { SEED_ITEMS } from "./seed";
import type { Business, Item, Party, State, Unit } from "./types";

/**
 * Starting item lists for each kind of shop, so a new shop can scan its first parchi straight away.
 * Rates are examples and GST rates must be checked by the shop. "aliases" are the ways customers write the item.
 */

export type Trade = "kirana" | "sanitary" | "hardware" | "electrical" | "paints" | "other";

export const TRADES: { id: Trade; label: string; hi: string; eg: string }[] = [
  { id: "sanitary", label: "Sanitary and plumbing", hi: "सैनिटरी / प्लंबिंग", eg: "CPVC pipe, ball valve, pillar cock, basin" },
  { id: "hardware", label: "Hardware", hi: "हार्डवेयर", eg: "Screws, hinges, locks, tower bolts" },
  { id: "electrical", label: "Electrical", hi: "इलेक्ट्रिकल", eg: "Wire, MCB, switches, LED bulbs" },
  { id: "paints", label: "Paints", hi: "पेंट", eg: "Emulsion, primer, putty, brushes" },
  { id: "kirana", label: "Kirana and FMCG", hi: "किराना / FMCG", eg: "Atta, oil, rice, soap" },
  { id: "other", label: "Something else", hi: "कुछ और", eg: "Start with an empty item list" },
];

type Row = [name: string, nameHi: string, brand: string, hsn: string, unit: Unit, rate: number, gst: number, aliases: string[]];

const LISTS: Record<Exclude<Trade, "kirana" | "other">, Row[]> = {
  sanitary: [
    ["CPVC Pipe 1/2 inch (3 m)", "सीपीवीसी पाइप 1/2 इंच", "Astral", "3917", "PCS", 265, 18, ["cpvc 1/2", "half inch pipe", "aadha inch pipe"]],
    ["CPVC Pipe 3/4 inch (3 m)", "सीपीवीसी पाइप 3/4 इंच", "Astral", "3917", "PCS", 395, 18, ["cpvc 3/4", "pona inch pipe"]],
    ["CPVC Elbow 1/2 inch", "सीपीवीसी एल्बो 1/2", "Astral", "3917", "PCS", 14, 18, ["elbow 1/2", "elbo", "L bend"]],
    ["CPVC Tee 1/2 inch", "सीपीवीसी टी 1/2", "Astral", "3917", "PCS", 18, 18, ["tee 1/2", "T 1/2"]],
    ["UPVC Ball Valve 1/2 inch", "बॉल वाल्व 1/2", "Supreme", "8481", "PCS", 95, 18, ["ball valve", "bal valve", "valv"]],
    ["Pillar Cock Brass Chrome", "पिलर कॉक", "Jaquar", "8481", "PCS", 1450, 18, ["piller cock", "pillar tap", "basin tap"]],
    ["Bib Cock Brass Chrome", "बिब कॉक", "Jaquar", "8481", "PCS", 1180, 18, ["bib cock", "bibcock", "tonti", "tap"]],
    ["Angle Valve Chrome", "एंगल वाल्व", "Parryware", "8481", "PCS", 420, 18, ["angle cock", "angle valv"]],
    ["Wash Basin White 20x16", "वॉश बेसिन", "Hindware", "6910", "PCS", 1650, 18, ["basin", "wash basin", "besin"]],
    ["EWC Floor Mount White", "कमोड", "Hindware", "6910", "PCS", 5400, 18, ["commode", "ewc", "western seat"]],
    ["Health Faucet with Tube", "हेल्थ फॉसेट", "Parryware", "8481", "SET", 690, 18, ["health faucet", "jet spray", "muslim shower"]],
    ["Connection Pipe 18 inch", "कनेक्शन पाइप", "Hindware", "3917", "PCS", 130, 18, ["connection pipe", "connector"]],
    ["Teflon Tape", "टेफ्लॉन टेप", "Generic", "3919", "ROLL", 12, 18, ["teflon", "tape", "safed tape"]],
    ["PVC Solvent Cement 100 ml", "सॉल्वेंट", "Astral", "3506", "PCS", 120, 18, ["solvent", "cement tube", "jodne wala"]],
    ["Water Tank 1000 L Triple Layer", "पानी की टंकी 1000 लीटर", "Sintex", "3925", "PCS", 7200, 18, ["tanki", "tank 1000", "sintex"]],
  ],
  hardware: [
    ["Wood Screw 1 inch (box of 100)", "स्क्रू 1 इंच", "Generic", "7318", "BOX", 85, 18, ["screw 1", "pench", "ek inch screw"]],
    ["Wood Screw 1.5 inch (box of 100)", "स्क्रू 1.5 इंच", "Generic", "7318", "BOX", 120, 18, ["screw 1.5", "dedh inch screw"]],
    ["Butt Hinge SS 4 inch", "कब्जा 4 इंच", "Godrej", "8302", "PCS", 95, 18, ["kabja", "hinge", "kabza"]],
    ["Tower Bolt SS 6 inch", "टावर बोल्ट 6 इंच", "Dorset", "8302", "PCS", 110, 18, ["tower bolt", "chitkani", "latch"]],
    ["Door Handle SS 8 inch", "हैंडल 8 इंच", "Dorset", "8302", "PCS", 180, 18, ["handle", "hendal"]],
    ["Padlock 50 mm", "ताला 50 मिमी", "Godrej", "8301", "PCS", 420, 18, ["tala", "lock", "padlock"]],
    ["Mortise Lock Set", "मोर्टिस लॉक", "Godrej", "8301", "SET", 1650, 18, ["mortise", "door lock"]],
    ["Wire Nails 2 inch (1 kg)", "कील 2 इंच", "Generic", "7317", "KG", 95, 18, ["keel", "kil", "nails"]],
    ["Fevicol SH 1 kg", "फेविकोल 1 किलो", "Pidilite", "3506", "PCS", 340, 18, ["fevicol", "favicol"]],
    ["M-Seal 100 g", "एम-सील", "Pidilite", "3214", "PCS", 70, 18, ["mseal", "m seal"]],
    ["Drill Bit Set 13 pcs", "ड्रिल बिट सेट", "Bosch", "8207", "SET", 650, 18, ["drill bit", "bit set"]],
    ["Wall Plug 8 mm (pack of 100)", "गिट्टी 8 मिमी", "Generic", "3926", "PKT", 60, 18, ["gitti", "rawl plug", "plug"]],
  ],
  electrical: [
    ["House Wire 1.5 sq mm (90 m)", "वायर 1.5 एमएम", "Havells", "8544", "ROLL", 1650, 18, ["1.5 wire", "dedh mm wire", "taar"]],
    ["House Wire 2.5 sq mm (90 m)", "वायर 2.5 एमएम", "Havells", "8544", "ROLL", 2650, 18, ["2.5 wire", "dhai mm wire"]],
    ["MCB Single Pole 16 A", "एमसीबी 16 ए", "Legrand", "8536", "PCS", 210, 18, ["mcb 16", "mcb"]],
    ["MCB Single Pole 32 A", "एमसीबी 32 ए", "Legrand", "8536", "PCS", 230, 18, ["mcb 32"]],
    ["Modular Switch 6 A", "स्विच 6 ए", "Anchor", "8536", "PCS", 45, 18, ["switch", "button"]],
    ["Modular Socket 6 A", "सॉकेट 6 ए", "Anchor", "8536", "PCS", 85, 18, ["socket", "plug point"]],
    ["LED Bulb 9 W", "एलईडी बल्ब 9 वॉट", "Philips", "8539", "PCS", 110, 12, ["bulb 9", "led 9 watt", "balb"]],
    ["LED Batten 20 W", "एलईडी ट्यूबलाइट 20 वॉट", "Syska", "9405", "PCS", 290, 18, ["tubelight", "tube light", "batten"]],
    ["Ceiling Fan 1200 mm", "सीलिंग फैन", "Crompton", "8414", "PCS", 1850, 18, ["pankha", "fan", "ceiling fan"]],
    ["PVC Conduit Pipe 20 mm (3 m)", "कंड्यूट पाइप", "Precision", "3917", "PCS", 55, 18, ["conduit", "pipe 20"]],
    ["Insulation Tape", "इंसुलेशन टेप", "Anchor", "3919", "ROLL", 15, 18, ["tape", "black tape", "kali tape"]],
    ["Extension Board 4 socket", "एक्सटेंशन बोर्ड", "Anchor", "8536", "PCS", 380, 18, ["extension", "board"]],
  ],
  paints: [
    ["Interior Emulsion White 20 L", "इमल्शन सफेद 20 ली", "Asian Paints", "3209", "PCS", 4800, 18, ["emulsion", "tractor emulsion", "white 20"]],
    ["Interior Emulsion White 4 L", "इमल्शन सफेद 4 ली", "Asian Paints", "3209", "PCS", 1050, 18, ["emulsion 4"]],
    ["Exterior Emulsion 20 L", "एक्सटीरियर इमल्शन 20 ली", "Berger", "3209", "PCS", 6900, 18, ["exterior", "weather coat"]],
    ["Wall Primer 20 L", "प्राइमर 20 ली", "Asian Paints", "3209", "PCS", 2600, 18, ["primer", "praimer"]],
    ["Wall Putty 40 kg", "वॉल पुट्टी 40 किलो", "Birla", "3214", "BAG", 950, 18, ["putty", "putti", "birla putty"]],
    ["Enamel Paint 1 L", "इनेमल पेंट 1 ली", "Asian Paints", "3208", "PCS", 420, 18, ["enamel", "oil paint", "synthetic"]],
    ["Thinner 1 L", "थिनर 1 ली", "Generic", "3814", "PCS", 140, 18, ["thinner", "tarpin"]],
    ["Paint Brush 4 inch", "ब्रश 4 इंच", "Generic", "9603", "PCS", 90, 18, ["brush 4", "burush"]],
    ["Paint Roller 9 inch", "रोलर 9 इंच", "Generic", "9603", "PCS", 180, 18, ["roller", "rolar"]],
    ["Sand Paper (sheet)", "रेगमाल", "Generic", "6805", "PCS", 10, 18, ["regmal", "sand paper", "ragmal"]],
  ],
};

export function starterItems(trade: Trade): Item[] {
  if (trade === "kirana") return SEED_ITEMS.map((i) => ({ ...i }));
  if (trade === "other") return [];
  return LISTS[trade].map(([name, nameHi, brand, hsn, unit, rate, gst, aliases], i) => ({
    id: `st${i + 1}`, name, nameHi, brand, hsn, unit, rate, gst, aliases,
    sku: name.replace(/[^A-Za-z0-9]+/g, " ").trim().split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 6) + "-" + (i + 1),
    // stock is not tracked until the shop enters it, so a new shop sees no false "low stock" alerts
  }));
}

/** A brand-new shop: the owner's details, the starter items and just a cash customer. */
export function freshState(business: Business, trade: Trade, ownerName: string, ownerPhone: string, lang: State["lang"]): State {
  const cash: Party = { id: "cash", name: "Cash customer", type: "customer", state: business.state, stateCode: business.stateCode, kind: "retail", creditDays: 0 };
  return {
    lang,
    business: { ...business, trade, nextInvoice: 1, nextEstimate: 1 },
    members: [{ id: "m1", name: ownerName || "Owner", phone: ownerPhone, role: "Owner" }],
    items: starterItems(trade),
    parties: [cash],
    docs: [],
    bills: [],
    payments: [],
    reminders: [],
  };
}
