---
title: ParchiPe Reader
emoji: 🧾
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
license: apache-2.0
---

# ParchiPe reader

Reads a parchi photo (handwritten or printed, Hindi + English) with the open model
[Qwen3-VL-2B-Instruct](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct) (Apache-2.0) and returns the item lines as JSON.
The ParchiPe app calls it from its server when the free on-phone reader is unsure.

## Endpoints

- `GET /` health: `{ "ready": true, "model": "...", "error": null }`
- `POST /read` with header `Authorization: Bearer <OCR_SERVICE_KEY>` and body `{ "image": "data:image/jpeg;base64,..." }`
  returns `{ "party": "...", "lines": [{ "raw", "qty", "unit", "rate", "confidence" }], "seconds": 42.1 }`

## Settings (Space → Settings → Variables and secrets)

| Name | What |
|---|---|
| `OCR_SERVICE_KEY` (secret) | Any long random text. Put the same value in Vercel. Without it, anyone can use the Space. |
| `MODEL_ID` (optional) | Default `Qwen/Qwen3-VL-2B-Instruct`. `Qwen/Qwen3-VL-4B-Instruct` reads better but is slower and needs more memory. |
| `MAX_SIDE` (optional) | Longest photo side in pixels, default 1280. Smaller is faster. |
| `THREADS` (optional) | CPU threads. Set to the number of real cores; default is all logical cores. |

## Speed

On the free CPU Space, expect tens of seconds per photo (more for long parchis). The Space sleeps when unused;
the first request after that waits for it to wake up and load the model (a few minutes).
A paid GPU Space (Settings → Hardware) makes it a few seconds per photo with no code change.
