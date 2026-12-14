import Anthropic from "@anthropic-ai/sdk";
import { dbOn, checkFeature } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";
import { parse } from "@/lib/parchi-text";

// the free CPU reader can take a minute or more per photo
export const maxDuration = 300;

const UNITS = ["PCS", "BOX", "KG", "BAG", "LTR", "PKT", "DOZ", "TON", "MTR", "FT", "SET", "ROLL"];

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["party", "lines"],
  properties: {
    party: { type: "string", description: "Customer or shop name written on the parchi, exactly as written. Empty string if none." },
    lines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["raw", "qty", "unit", "rate", "confidence"],
        properties: {
          raw: { type: "string", description: "Item text exactly as written, in its original script (Hindi or English). No quantity or rate." },
          qty: { type: "number" },
          unit: { type: "string", enum: UNITS },
          rate: { type: "number", description: "Rate per unit in rupees. 0 if not written." },
          confidence: { type: "number", description: "0 to 1: how sure you are about this line." },
        },
      },
    },
  },
};

const PROMPT = `This is a photo of a parchi: a handwritten or printed order slip from an Indian shop. It may be in Hindi, English or both.
Read every item line. For each line give the item text exactly as written (keep the original script; include size words like 5 kg or 250 g), the quantity, the unit and the rate per unit in rupees.
Units: use KG for kilo/किलो, LTR for litre/लीटर, BAG for bag/बोरी, BOX for box/डिब्बा/पेटी, DOZ for dozen/दर्जन, PKT for packet, TON for ton, otherwise PCS.
Lines are often written as "qty × rate" or "qty @ rate". Skip totals, dates and signatures.
If a value is unclear, give your best reading and a lower confidence. Do not invent lines that are not on the slip.`;

/** Free self-hosted reader (ocr-service/, on a Hugging Face Space). Returns null if it is off or fails. */
async function readWithOwnModel(image: string) {
  const url = process.env.OCR_SERVICE_URL;
  if (!url) return null;
  try {
    const r = await fetch(`${url.replace(/\/$/, "")}/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.OCR_SERVICE_KEY ? { Authorization: `Bearer ${process.env.OCR_SERVICE_KEY}` } : {}) },
      body: JSON.stringify({ image }),
      // slow CPU hosts can need more; keep under the route's maxDuration in production
      signal: AbortSignal.timeout(Number(process.env.OCR_SERVICE_TIMEOUT_MS) || 270_000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { party?: string | null; lines?: { raw: string; qty: number; unit: string; rate: number; confidence: number }[] };
    if (!j.lines?.length) return null;
    return { party: j.party || undefined, lines: j.lines.map((l) => ({ ...l, unit: UNITS.includes(l.unit) ? l.unit : "PCS" })), engine: "own" };
  } catch {
    return null;
  }
}

/**
 * Google Cloud Vision: reads printed and handwritten Hindi + English text in a second or two,
 * about ₹0.13 a photo after the first 1,000 free each month. It only returns text; our own parser
 * (lib/parchi-text.ts) turns that text into item lines. Returns null if it is off or fails.
 */
async function readWithGoogle(data: string) {
  const key = process.env.GOOGLE_VISION_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requests: [{
        image: { content: data },
        features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
        imageContext: { languageHints: ["hi", "en"] },
      }] }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { responses?: { error?: unknown; fullTextAnnotation?: GText }[] };
    const t = j.responses?.[0];
    if (!t || t.error || !t.fullTextAnnotation) return null;
    const lines = visionLines(t.fullTextAnnotation);
    const pageConf = (t.fullTextAnnotation.pages ?? []).reduce((a, p, _i, all) => a + (p.confidence ?? 0.8) / all.length, 0) * 100;
    const out = parse(lines, pageConf || 80, t.fullTextAnnotation.text ?? "");
    if (!out.lines.length) return null;
    return { party: out.party, lines: out.lines, engine: "google" };
  } catch {
    return null;
  }
}

interface GSymbol { text?: string; property?: { detectedBreak?: { type?: string } } }
interface GText { text?: string; pages?: { confidence?: number; blocks?: { paragraphs?: { words?: { confidence?: number; symbols?: GSymbol[] }[] }[] }[] }[] }

/** Rebuild the written lines from Vision's words, with each line's average word confidence. */
function visionLines(t: GText) {
  const out: { text: string; conf: number }[] = [];
  let text = "", confs: number[] = [];
  const end = () => { if (text.trim()) out.push({ text: text.trim(), conf: confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : 0.8 }); text = ""; confs = []; };
  for (const page of t.pages ?? []) for (const block of page.blocks ?? []) for (const para of block.paragraphs ?? []) {
    for (const word of para.words ?? []) {
      confs.push(word.confidence ?? 0.8);
      for (const sym of word.symbols ?? []) {
        text += sym.text ?? "";
        const br = sym.property?.detectedBreak?.type;
        if (br === "SPACE" || br === "SURE_SPACE") text += " ";
        else if (br === "EOL_SURE_SPACE" || br === "LINE_BREAK") end();
      }
    }
    end();
  }
  return out;
}

type Reader = "google" | "claude" | "own";
const on: Record<Reader, () => boolean> = {
  google: () => !!process.env.GOOGLE_VISION_API_KEY,
  claude: () => !!process.env.ANTHROPIC_API_KEY,
  own: () => !!process.env.OCR_SERVICE_URL,
};

/** Readers to try, in order. READER_ORDER (e.g. "google,claude,own") changes the order; cheapest and fastest first by default. */
function readers(): Reader[] {
  const want = (process.env.READER_ORDER ?? "google,claude,own").split(",").map((x) => x.trim()) as Reader[];
  const all: Reader[] = [...want.filter((r) => r in on), ...(["google", "claude", "own"] as Reader[]).filter((r) => !want.includes(r))];
  return all.filter((r) => on[r]());
}

/** Lets the scan screen know whether a server reader is switched on, and which. */
export async function GET() {
  return Response.json({ configured: readers().length > 0, google: on.google(), claude: on.claude(), own: on.own() });
}

export async function POST(req: Request) {
  const order = readers();
  if (!order.length) return Response.json({ error: "not_configured" }, { status: 503 });

  if (dbOn()) {
    const a = await allowed(req, "edit");
    if ("error" in a) return Response.json({ error: a.error }, { status: a.status });
    const no = await checkFeature(a.s.shop, "aiReader");
    if (no) return Response.json({ error: no, upgrade: true }, { status: 402 });
  }
  const { image } = (await req.json()) as { image?: string };
  const m = image?.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) return Response.json({ error: "Send a JPG, PNG or WebP photo." }, { status: 400 });

  let last: { status: number; body: unknown } = { status: 502, body: { error: "The reader could not read this photo." } };
  for (const r of order) {
    if (r === "google") {
      const g = await readWithGoogle(m[2]);
      if (g) return Response.json(g);
    } else if (r === "own") {
      const o = await readWithOwnModel(image!);
      if (o) return Response.json(o);
    } else {
      const c = await readWithClaude(m[1], m[2]);
      if (c.ok) return Response.json(c.body);
      last = c;
    }
  }
  return Response.json(last.body, { status: last.status });
}

async function readWithClaude(mediaType: string, data: string): Promise<{ ok: boolean; status: number; body: unknown }> {
  const fail = (status: number, error: string) => ({ ok: false, status, body: { error } });

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: (process.env.SCAN_EFFORT as "low" | "medium" | "high" | undefined) ?? "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType as "image/jpeg", data } },
          { type: "text", text: PROMPT },
        ],
      }],
    });
    if (res.stop_reason === "refusal") return fail(422, "The reader could not process this photo.");
    const text = res.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return fail(502, "No reading returned.");
    const out = JSON.parse(text.text) as { party: string; lines: { raw: string; qty: number; unit: string; rate: number; confidence: number }[] };
    return { ok: true, status: 200, body: {
      engine: "claude",
      party: out.party || undefined,
      lines: out.lines.map((l) => ({ ...l, unit: UNITS.includes(l.unit) ? l.unit : "PCS", confidence: Math.max(0, Math.min(1, l.confidence)) })),
    } };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return fail(502, "The AI key is not valid.");
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Too many requests. Try again in a minute.");
    if (e instanceof Anthropic.APIError) return fail(502, `AI reader error ${e.status}`);
    return fail(500, "Could not read this photo.");
  }
}
