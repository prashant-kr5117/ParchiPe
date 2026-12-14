"""
ParchiPe reader: a free, self-hosted service that reads a parchi photo (handwritten or printed,
Hindi + English) with an open vision-language model and returns the item lines as JSON.

Runs on a free Hugging Face Space (CPU). The ParchiPe app calls POST /read from its server.
Model: Qwen/Qwen3-VL-2B-Instruct (Apache-2.0). Change with the MODEL_ID variable.
"""

import base64
import io
import json
import os
import re
import threading
import time

import torch
from fastapi import FastAPI, Header, HTTPException
from PIL import Image
from pydantic import BaseModel
from transformers import AutoModelForImageTextToText, AutoProcessor

MODEL_ID = os.environ.get("MODEL_ID", "Qwen/Qwen3-VL-2B-Instruct")
API_KEY = os.environ.get("OCR_SERVICE_KEY", "")  # shared secret with the ParchiPe app
MAX_SIDE = int(os.environ.get("MAX_SIDE", "1280"))  # smaller photo = faster on CPU
MAX_NEW_TOKENS = int(os.environ.get("MAX_NEW_TOKENS", "900"))

torch.set_num_threads(int(os.environ.get("THREADS", os.cpu_count() or 2)))

app = FastAPI(title="ParchiPe reader")

state = {"model": None, "processor": None, "error": None, "loaded_at": None}
run_lock = threading.Lock()  # one photo at a time: the CPU is shared


def load_model():
    try:
        gpu = torch.cuda.is_available()
        processor = AutoProcessor.from_pretrained(MODEL_ID)
        model = AutoModelForImageTextToText.from_pretrained(
            MODEL_ID,
            dtype=torch.bfloat16 if gpu else torch.float32,
        )
        if gpu:
            model = model.to("cuda")
        model.eval()
        state.update(model=model, processor=processor, loaded_at=time.time())
    except Exception as e:  # shown on GET / so the problem is visible
        state["error"] = f"{type(e).__name__}: {e}"


threading.Thread(target=load_model, daemon=True).start()

PROMPT = """This photo is a parchi: a handwritten or printed order slip from an Indian shop, in Hindi, English or both.
Read every item line. Reply with JSON only, no other text, in exactly this shape:
{"party": "customer or shop name written on the slip, or empty string",
 "lines": [{"raw": "item text exactly as written, in its original script, including sizes like 5 kg", "qty": 10, "unit": "BAG", "rate": 245}]}
Rules:
- unit is one of PCS, BOX, KG, BAG, LTR, PKT, DOZ, TON. kilo/किलो = KG, litre/लीटर = LTR, bori/बोरी = BAG, dibba/पेटी = BOX, dozen/दर्जन = DOZ, packet/पैकेट = PKT, otherwise PCS.
- Lines are often written "qty x rate" or "qty @ rate". rate is the price per unit in rupees; use 0 if no rate is written.
- Skip totals, dates, phone numbers and signatures. Do not invent lines."""

UNITS = {"PCS", "BOX", "KG", "BAG", "LTR", "PKT", "DOZ", "TON"}


class ReadRequest(BaseModel):
    image: str  # data URL: data:image/jpeg;base64,...


def to_image(data_url: str) -> Image.Image:
    m = re.match(r"^data:image/(jpeg|jpg|png|webp);base64,(.+)$", data_url, re.S)
    if not m:
        raise HTTPException(400, "Send a JPG, PNG or WebP photo as a data URL.")
    img = Image.open(io.BytesIO(base64.b64decode(m.group(2)))).convert("RGB")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    return img


def num(v, default=0.0) -> float:
    try:
        return float(str(v).replace(",", "").strip())
    except (TypeError, ValueError):
        return default


def parse(text: str) -> dict:
    """Pull the JSON object out of the model's reply and clean it up."""
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON in reply")
    data = json.loads(text[start : end + 1])
    lines = []
    for ln in data.get("lines") or []:
        raw = re.sub(r"^\s*\d{1,3}\s*[.)-]\s*", "", str(ln.get("raw", ""))).strip()  # drop "1." numbering
        qty = num(ln.get("qty"), 1) or 1
        rate = num(ln.get("rate"), 0)
        unit = str(ln.get("unit", "PCS")).upper().strip()
        if not raw:
            continue
        # the model gives no confidence score: lines without a rate get a lower one so the shop checks them
        lines.append({"raw": raw, "qty": qty, "unit": unit if unit in UNITS else "PCS", "rate": rate,
                      "confidence": 0.8 if rate > 0 else 0.5})
    party = str(data.get("party") or "").strip()
    return {"party": party or None, "lines": lines}


@app.get("/")
def health():
    return {
        "ok": state["error"] is None,
        "ready": state["model"] is not None,
        "model": MODEL_ID,
        "error": state["error"],
        "device": "cuda" if torch.cuda.is_available() else "cpu",
    }


@app.post("/read")
def read(req: ReadRequest, authorization: str = Header(default="")):
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(401, "Wrong or missing key")
    if state["error"]:
        raise HTTPException(500, f"Model failed to load: {state['error']}")
    if state["model"] is None:
        raise HTTPException(503, "The reader is still starting up. Try again in a minute.")

    img = to_image(req.image)
    model, processor = state["model"], state["processor"]
    messages = [{"role": "user", "content": [{"type": "image", "image": img}, {"type": "text", "text": PROMPT}]}]

    t0 = time.time()
    with run_lock:
        inputs = processor.apply_chat_template(
            messages, tokenize=True, add_generation_prompt=True, return_dict=True, return_tensors="pt"
        ).to(model.device)
        with torch.inference_mode():
            out = model.generate(**inputs, max_new_tokens=MAX_NEW_TOKENS, do_sample=False)
        trimmed = out[:, inputs["input_ids"].shape[1] :]
        text = processor.batch_decode(trimmed, skip_special_tokens=True, clean_up_tokenization_spaces=False)[0]

    try:
        result = parse(text)
    except (ValueError, json.JSONDecodeError):
        raise HTTPException(502, "The reader could not make sense of this photo.")
    result.update(engine=MODEL_ID, seconds=round(time.time() - t0, 1))
    return result
