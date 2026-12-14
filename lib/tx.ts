import type { Lang } from "./types";
import { STRINGS } from "./locales/strings";

/**
 * Screen text in the shop's language. Write the English text: tx("Sales today").
 * Translations live in lib/locales/<lang>.txt (one "id|text" per line, ids from en.txt)
 * and are built into lib/locales/strings.ts by scripts/build-locales.py.
 * Anything not yet translated shows in English.
 */
let current: Lang = "en";
export const setTxLang = (l: Lang) => { current = l; };
export const txLang = () => current;

export function tx(en: string, vars?: Record<string, string | number>): string {
  let s = current === "en" ? en : STRINGS[en]?.[current] ?? en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Translates plain strings; leaves numbers, elements and already-translated text as they are. */
export function txNode<T>(n: T): T | string {
  return typeof n === "string" ? tx(n) : n;
}
