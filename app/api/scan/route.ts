import Anthropic from "@anthropic-ai/sdk";
import { dbOn, checkFeature } from "@/lib/server/db";
import { allowed } from "@/lib/server/auth";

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

/** Lets the scan screen know whether a server reader is switched on, so it can skip the slower phone reader. */
export async function GET() {
  return Response.json({ configured: !!(process.env.OCR_SERVICE_URL || process.env.ANTHROPIC_API_KEY), claude: !!process.env.ANTHROPIC_API_KEY, own: !!process.env.OCR_SERVICE_URL });
}

export async function POST(req: Request) {
  if (!process.env.OCR_SERVICE_URL && !process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  if (dbOn()) {
    const a = await allowed(req, "edit");
    if ("error" in a) return Response.json({ error: a.error }, { status: a.status });
    const no = await checkFeature(a.s.shop, "aiReader");
    if (no) return Response.json({ error: no, upgrade: true }, { status: 402 });
  }
  const { image } = (await req.json()) as { image?: string };
  const m = image?.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) return Response.json({ error: "Send a JPG, PNG or WebP photo." }, { status: 400 });

  // Claude reads in seconds; our own free model is slower on CPU. READER_ORDER=own,claude puts the free one first.
  const ownFirst = (process.env.READER_ORDER ?? "claude,own").trim().startsWith("own") || !process.env.ANTHROPIC_API_KEY;
  if (ownFirst) {
    const own = await readWithOwnModel(image!);
    if (own) return Response.json(own);
    if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "The reader could not read this photo." }, { status: 502 });
  }
  const viaClaude = await readWithClaude(m[1], m[2]);
  if (viaClaude.ok || ownFirst) return Response.json(viaClaude.body, { status: viaClaude.status });
  const own = await readWithOwnModel(image!);
  return own ? Response.json(own) : Response.json(viaClaude.body, { status: viaClaude.status });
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
