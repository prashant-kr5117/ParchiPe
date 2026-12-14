"""Builds lib/locales/strings.ts from lib/locales/<lang>.txt.

en.txt lists every screen text as "id|English". Each other file has "id|translation" lines
(missing ids fall back to English). Run: py -3 scripts/build-locales.py
"""
import json, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent / "lib" / "locales"

def read(p):
    out = {}
    for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        i, _, text = line.partition("|")
        if not i.strip().isdigit() or not text.strip():
            sys.exit(f"{p.name}:{n}: expected 'id|text', got {line!r}")
        out[int(i)] = text.strip()
    return out

en = read(root / "en.txt")
table = {s: {} for s in en.values()}
for p in sorted(root.glob("*.txt")):
    if p.stem == "en":
        continue
    tr = read(p)
    extra = set(tr) - set(en)
    if extra:
        sys.exit(f"{p.name}: ids not in en.txt: {sorted(extra)[:10]}")
    for i, text in tr.items():
        table[en[i]][p.stem] = text
    print(f"{p.stem}: {len(tr)}/{len(en)} translated")

body = json.dumps(table, ensure_ascii=False, indent=1)
(root / "strings.ts").write_text(
    "// Built by scripts/build-locales.py from lib/locales/*.txt. Do not edit by hand.\n"
    'import type { Lang } from "../types";\n\n'
    f"export const STRINGS: Record<string, Partial<Record<Lang, string>>> = {body};\n",
    encoding="utf-8",
)
