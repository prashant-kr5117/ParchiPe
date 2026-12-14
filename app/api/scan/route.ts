import Anthropic from "@anthropic-ai/sdk";
import { dbOn, checkFeature } from "@/lib/server/db";
import { sessionPhone } from "@/lib/server/session";

// the free CPU reader can take a minute or more per photo
export const maxDuration = 300;

const UNITS = ["PCS", "BOX", "KG", "BAG", "LTR", "PKT", "DOZ", "TON"];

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

export async function POST(req: Request) {
  if (!process.env.OCR_SERVICE_URL && !process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  if (dbOn()) {
    const phone = sessionPhone(req);
    if (!phone) return Response.json({ error: "Please log in first." }, { status: 401 });
    const no = await checkFeature(phone, "aiReader");
    if (no) return Response.json({ error: no, upgrade: true }, { status: 402 });
  }
  const { image } = (await req.json()) as { image?: string };
  const m = image?.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) return Response.json({ error: "Send a JPG, PNG or WebP photo." }, { status: 400 });

  // 1. our own free model; 2. Claude, only if the free one is off or fails
  const own = await readWithOwnModel(image!);
  if (own) return Response.json(own);
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "The reader could not read this photo." }, { status: 502 });

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: m[1] as "image/jpeg", data: m[2] } },
          { type: "text", text: PROMPT },
        ],
      }],
    });
    if (res.stop_reason === "refusal") return Response.json({ error: "The reader could not process this photo." }, { status: 422 });
    const text = res.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return Response.json({ error: "No reading returned." }, { status: 502 });
    const out = JSON.parse(text.text) as { party: string; lines: { raw: string; qty: number; unit: string; rate: number; confidence: number }[] };
    return Response.json({
      party: out.party || undefined,
      lines: out.lines.map((l) => ({ ...l, unit: UNITS.includes(l.unit) ? l.unit : "PCS", confidence: Math.max(0, Math.min(1, l.confidence)) })),
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "The AI key is not valid." }, { status: 502 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: `AI reader error ${e.status}` }, { status: 502 });
    return Response.json({ error: "Could not read this photo." }, { status: 500 });
  }
}
