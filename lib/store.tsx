"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { normalize, rematch } from "./match";
import { buildReviewDoc, seedState, todayISO, upgradeState } from "./seed";
import { similarity } from "./match";
import { matchLine } from "./match";
import { can, type Role } from "./roles";
import { setTxLang } from "./tx";
import type { StockKind, StockMove, Bill, BillLine, BillType, Business, Doc, DocLine, EstStatus, Item, Lang, Member, Party, Payment, PayMode, Reminder, SampleId, State, Unit, ZohoSync } from "./types";

/** Money taken when the bill is made. */
export interface PaidNow { amount: number; mode: PayMode }

export interface ReadResult { by?: "ai" | "ocr"; party?: string; lines: { raw: string; qty: number; unit: Unit; rate: number; confidence: number }[] }

/**
 * Demo data store. Everything lives in the browser (localStorage) so the prototype runs with no backend.
 * Each action here maps to one API call in the real product (see the architecture plan).
 */

const KEY = "parchipe-demo-v1";
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function load(): State {
  let s: State | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = JSON.parse(raw) as State;
  } catch {}
  s = upgradeState(s ?? seedState());
  // plan picked on the pricing page before logging in
  try {
    const picked = localStorage.getItem("parchipe-plan") as State["business"]["plan"] | null;
    if (picked && ["free", "basic", "pro", "enterprise"].includes(picked)) {
      s = { ...s, business: { ...s.business, plan: picked } };
      localStorage.removeItem("parchipe-plan");
    }
  } catch {}
  return s;
}

export function guessParty(hint: string | undefined, parties: Party[]) {
  if (!hint) return undefined;
  const n = normalize(hint);
  const best = parties
    .map((p) => ({ p, s: similarity(n, normalize(p.name)) }))
    .sort((a, b) => b.s - a.s)[0];
  return best && best.s > 0.5 ? best.p.id : undefined;
}

export interface Cloud { on: boolean; phone?: string; user?: string; name?: string; role: Role; status: "idle" | "saving" | "saved" | "error" }

const ROLE_KEY = "parchipe-demo-role";

interface Api {
  state: State;
  ready: boolean;
  cloud: Cloud;
  /** Demo mode only: see the app as another role. */
  tryRole(role: Role): void;
  setPlan(plan: NonNullable<Business["plan"]>): Promise<string | null>;
  logout(): Promise<void>;
  setLang(l: Lang): void;
  addDoc(input: { source: Doc["source"]; sample: SampleId; image?: string; name: string; partyId?: string; intent?: BillType; pages?: number }): string;
  finishReading(docId: string): void;
  finishReadingWith(docId: string, r: ReadResult): void;
  setZoho(billId: string, z: ZohoSync): void;
  updateLine(docId: string, lineId: string, patch: Partial<DocLine>): void;
  chooseItem(docId: string, lineId: string, itemId: string): void;
  approveLine(docId: string, lineId: string, approved: boolean): void;
  approveAllExact(docId: string): void;
  removeLine(docId: string, lineId: string): void;
  setDocParty(docId: string, partyId: string): void;
  deleteDoc(docId: string): void;
  billFromDoc(docId: string, type: BillType, paid?: PaidNow): string | undefined;
  createBill(input: { type: BillType; partyId: string; date: string; lines: BillLine[]; paid?: PaidNow }): string;
  addPayment(p: Omit<Payment, "id">): void;
  deletePayment(id: string): void;
  setEstStatus(billId: string, status: EstStatus, lostReason?: string): void;
  markSent(billId: string): void;
  logReminder(r: Omit<Reminder, "id" | "at">): void;
  patchParty(id: string, patch: Partial<Party>): void;
  convertToInvoice(billId: string): string | undefined;
  cancelBill(billId: string): void;
  /** Goods received from a supplier: adds stock, records the purchase rate. Returns how many items changed. */
  stockIn(input: { date: string; partyId?: string; ref?: string; note?: string; lines: { itemId: string; qty: number; cost?: number }[] }): number;
  /** Set the counted stock of an item (damage, counting, returns). Records the difference. */
  adjustStock(itemId: string, counted: number, note: string): void;
  upsertItem(item: Item): void;
  deleteItem(id: string): void;
  importItems(items: Item[]): number;
  upsertParty(p: Party): void;
  updateBusiness(b: Partial<Business>): void;
  addMember(m: Member): void;
  removeMember(id: string): void;
  reset(): void;
  /** Onboarding: replace the workspace with a new shop (the plan is kept). */
  startShop(next: State): void;
}

const Ctx = createContext<Api | null>(null);

/** Keep the history small enough for the saved workspace. */
const MAX_MOVES = 3000;
const withMoves = (s: State, moves: StockMove[]) => (moves.length ? [...moves, ...(s.stockMoves ?? [])].slice(0, MAX_MOVES) : s.stockMoves);

/**
 * Invoices take stock out (sign -1); cancelling one puts it back (sign +1). Estimates do not touch stock.
 * Only items whose stock is tracked change, and each change is written to the stock history.
 */
function moveStock(items: Item[], lines: BillLine[], sign: 1 | -1, info: { kind: StockKind; date: string; ref?: string; billId?: string; partyId?: string }) {
  const moves: StockMove[] = [];
  const at = new Date().toISOString();
  const next = items.map((it) => {
    const used = lines.filter((l) => l.itemId === it.id).reduce((a, l) => a + l.qty, 0);
    if (!used || it.stock === undefined) return it;
    moves.push({ id: uid("sm"), itemId: it.id, at, qty: sign * used, ...info });
    return { ...it, stock: it.stock + sign * used };
  });
  return { items: next, moves };
}

function payNow(partyId: string, billId: string, paid?: PaidNow): Payment[] {
  return paid && paid.amount > 0 ? [{ id: uid("pay"), partyId, billId, amount: paid.amount, date: todayISO(), mode: paid.mode }] : [];
}

/** View-only roles (Accountant) can look at everything but every change is ignored. The server refuses them too. */
const ALWAYS_OK = new Set(["setLang", "tryRole", "logout", "setPlan", "reset", "startShop"]);
function readOnlyGuard(role: Role, api: Api): Api {
  if (can(role, "edit")) return api;
  const out = { ...api } as Record<string, unknown>;
  for (const [k, v] of Object.entries(api)) {
    if (typeof v === "function" && !ALWAYS_OK.has(k)) out[k] = () => undefined;
  }
  return out as unknown as Api;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => seedState());
  const [ready, setReady] = useState(false);
  const [cloud, setCloud] = useState<Cloud>({ on: false, role: "Owner", status: "idle" });
  const first = useRef(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const local = load();
    (async () => {
      // logged in with the database on: the server copy is the shop's real workspace
      try {
        const me = await fetch("/api/me").then((r) => r.json()) as { db: boolean; loggedIn: boolean; phone?: string; user?: string; name?: string; role?: Role; plan?: Business["plan"] };
        if (me.db && me.loggedIn && me.plan) {
          const res = await fetch("/api/state").then((r) => r.json()) as { data: State | null };
          // photos are kept on this device only; put them back on the parchis they belong to
          const photos = new Map(local.docs.filter((d) => d.image).map((d) => [d.id, d.image]));
          const base = upgradeState(res.data ?? seedState());
          const s: State = { ...base, docs: base.docs.map((d) => (photos.has(d.id) ? { ...d, image: photos.get(d.id) } : d)), business: { ...base.business, plan: me.plan } };
          setState(s);
          setCloud({ on: true, phone: me.phone, user: me.user, name: me.name, role: me.role ?? "Owner", status: res.data ? "saved" : "idle" });
          if (!res.data) first.current = false; // new shop: save the starting workspace straight away
          setReady(true);
          return;
        }
      } catch { /* offline or no server: work from this browser */ }
      const demoRole = localStorage.getItem(ROLE_KEY) as Role | null;
      if (demoRole) setCloud((c) => ({ ...c, role: demoRole }));
      setState(local);
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (first.current) { first.current = false; return; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full: keep working in memory */ }
    if (!cloud.on || !can(cloud.role, "edit")) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setCloud((c) => ({ ...c, status: "saving" }));
    saveTimer.current = setTimeout(async () => {
      const data = { ...state, docs: state.docs.map(({ image: _photo, ...d }) => d) };
      try {
        const r = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });
        if (r.status === 401) { location.href = "/login?signedOut=1"; return; } // this device was signed out
        setCloud((c) => ({ ...c, status: r.ok ? "saved" : "error" }));
      } catch {
        setCloud((c) => ({ ...c, status: "error" }));
      }
    }, 1200);
  }, [state, ready, cloud.on, cloud.role]);

  const mapDoc = useCallback((docId: string, f: (d: Doc, s: State) => Doc) => {
    setState((s) => ({ ...s, docs: s.docs.map((d) => (d.id === docId ? f(d, s) : d)) }));
  }, []);

  setTxLang(state.lang); // screens read the language while rendering
  const api = useMemo<Api>(() => readOnlyGuard(cloud.role, {
    state, ready, cloud,

    tryRole: (role) => {
      if (cloud.on) return;
      if (role === "Owner") localStorage.removeItem(ROLE_KEY); else localStorage.setItem(ROLE_KEY, role);
      setCloud((c) => ({ ...c, role }));
    },

    setPlan: async (plan) => {
      if (cloud.on) {
        const r = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan }) }).catch(() => null);
        if (!r?.ok) return "Could not change the plan. Please try again.";
      }
      setState((s) => ({ ...s, business: { ...s.business, plan } }));
      return null;
    },

    logout: async () => {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
      try { localStorage.removeItem(KEY); localStorage.removeItem("parchipe-login"); } catch {}
    },

    setLang: (lang) => setState((s) => ({ ...s, lang })),

    addDoc: ({ source, sample, image, name, partyId, intent, pages }) => {
      const id = uid("d");
      setState((s) => ({
        ...s,
        docs: [{ id, name, createdAt: new Date().toISOString(), source, sample, image, status: "processing", lines: [], partyId, intent, pages }, ...s.docs],
      }));
      return id;
    },

    finishReading: (docId) => mapDoc(docId, (d, s) => {
      const built = buildReviewDoc(d.id, d.sample, s.items, d.createdAt);
      return { ...d, status: "review", readBy: "sample", partyHint: built.partyHint, partyId: d.partyId ?? guessParty(built.partyHint, s.parties), lines: built.lines };
    }),

    finishReadingWith: (docId, r) => mapDoc(docId, (d, s) => ({
      ...d, status: "review", readBy: r.by ?? "ai", partyHint: r.party, partyId: d.partyId ?? guessParty(r.party, s.parties),
      lines: r.lines.map((l, i) => {
        const m = matchLine(l.raw, l.unit, l.rate, s.items);
        return { id: `${d.id}-l${i}`, raw: l.raw, qty: l.qty, unit: l.unit, rate: l.rate, confidence: l.confidence, itemId: m.itemId, status: m.status, reasons: m.reasons, approved: m.status === "exact" };
      }),
    })),

    setZoho: (billId, z) => setState((s) => ({ ...s, bills: s.bills.map((b) => (b.id === billId ? { ...b, zoho: z } : b)) })),

    updateLine: (docId, lineId, patch) => mapDoc(docId, (d, s) => ({
      ...d,
      lines: d.lines.map((l) => {
        if (l.id !== lineId) return l;
        const next = { ...l, ...patch };
        if (("rate" in patch || "unit" in patch) && next.itemId && l.reasons[0] !== "Chosen by you") return rematch(next, s.items);
        return next;
      }),
    })),

    chooseItem: (docId, lineId, itemId) => mapDoc(docId, (d) => ({
      ...d,
      lines: d.lines.map((l) => (l.id === lineId ? { ...l, itemId, status: "exact", reasons: ["Chosen by you", "Saved as a match for next time"], approved: true } : l)),
    })),

    approveLine: (docId, lineId, approved) => mapDoc(docId, (d) => ({
      ...d, lines: d.lines.map((l) => (l.id === lineId ? { ...l, approved } : l)),
    })),

    approveAllExact: (docId) => mapDoc(docId, (d) => ({
      ...d, lines: d.lines.map((l) => (l.status === "exact" ? { ...l, approved: true } : l)),
    })),

    removeLine: (docId, lineId) => mapDoc(docId, (d) => ({ ...d, lines: d.lines.filter((l) => l.id !== lineId) })),

    setDocParty: (docId, partyId) => mapDoc(docId, (d) => ({ ...d, partyId })),

    deleteDoc: (docId) => setState((s) => ({ ...s, docs: s.docs.filter((d) => d.id !== docId) })),

    // These three compute from the current state directly so they can return the new bill's id at once.
    billFromDoc: (docId, type, paid) => {
      const s = state;
      const doc = s.docs.find((d) => d.id === docId);
      if (!doc || !doc.partyId) return undefined;
      const lines = doc.lines.filter((l) => l.approved && l.itemId);
      if (!lines.length) return undefined;
      const billId = uid("b");
      // learn: remember the written text as an alias of the item the person chose
      const items = s.items.map((it) => {
        const learned = lines.filter((l) => l.itemId === it.id && l.reasons[0] === "Chosen by you").map((l) => l.raw)
          .filter((raw) => !it.aliases.some((a) => normalize(a) === normalize(raw)));
        return learned.length ? { ...it, aliases: [...it.aliases, ...learned] } : it;
      });
      const billLines: BillLine[] = lines.map((l) => {
        const it = items.find((i) => i.id === l.itemId)!;
        return { itemId: it.id, name: it.name, hsn: it.hsn, qty: l.qty, unit: l.unit, rate: l.rate, gst: it.gst };
      });
      const b = s.business;
      const number = type === "invoice" ? `${b.invoicePrefix}${String(b.nextInvoice).padStart(4, "0")}` : `${b.estimatePrefix}${String(b.nextEstimate).padStart(4, "0")}`;
      const bill: Bill = { id: billId, number, type, date: todayISO(), partyId: doc.partyId, lines: billLines, docId, status: "final", ...(type === "estimate" ? { estStatus: "draft" as const } : {}) };
      const out = type === "invoice" ? moveStock(items, billLines, -1, { kind: "sale", date: todayISO(), ref: number, billId, partyId: doc.partyId }) : { items, moves: [] };
      setState({
        ...s, items: out.items, stockMoves: withMoves(s, out.moves),
        payments: type === "invoice" ? [...payNow(doc.partyId, billId, paid), ...s.payments] : s.payments,
        business: { ...b, nextInvoice: b.nextInvoice + (type === "invoice" ? 1 : 0), nextEstimate: b.nextEstimate + (type === "estimate" ? 1 : 0) },
        bills: [bill, ...s.bills],
        docs: s.docs.map((d) => (d.id === docId ? { ...d, status: "billed", billId } : d)),
      });
      return billId;
    },

    createBill: ({ type, partyId, date, lines, paid }) => {
      const s = state;
      const id = uid("b");
      const b = s.business;
      const number = type === "invoice" ? `${b.invoicePrefix}${String(b.nextInvoice).padStart(4, "0")}` : `${b.estimatePrefix}${String(b.nextEstimate).padStart(4, "0")}`;
      const out = type === "invoice" ? moveStock(s.items, lines, -1, { kind: "sale", date, ref: number, billId: id, partyId }) : { items: s.items, moves: [] };
      setState({
        ...s,
        business: { ...b, nextInvoice: b.nextInvoice + (type === "invoice" ? 1 : 0), nextEstimate: b.nextEstimate + (type === "estimate" ? 1 : 0) },
        items: out.items, stockMoves: withMoves(s, out.moves),
        payments: type === "invoice" ? [...payNow(partyId, id, paid), ...s.payments] : s.payments,
        bills: [{ id, number, type, date, partyId, lines, status: "final", ...(type === "estimate" ? { estStatus: "draft" as const } : {}) }, ...s.bills],
      });
      return id;
    },

    convertToInvoice: (billId) => {
      const s = state;
      const est = s.bills.find((x) => x.id === billId);
      if (!est || est.type !== "estimate") return undefined;
      if (est.convertedTo) return est.convertedTo;
      const id = uid("b");
      const b = s.business;
      const inv: Bill = { ...est, id, type: "invoice", number: `${b.invoicePrefix}${String(b.nextInvoice).padStart(4, "0")}`, date: todayISO(), convertedFrom: est.id, convertedTo: undefined, estStatus: undefined, lostReason: undefined, sentAt: undefined, zoho: undefined };
      const out = moveStock(s.items, est.lines, -1, { kind: "sale", date: inv.date, ref: inv.number, billId: id, partyId: est.partyId });
      setState({
        ...s, items: out.items, stockMoves: withMoves(s, out.moves),
        business: { ...b, nextInvoice: b.nextInvoice + 1 },
        bills: [inv, ...s.bills.map((x) => (x.id === billId ? { ...x, convertedTo: id, estStatus: "accepted" as const } : x))],
      });
      return id;
    },

    cancelBill: (billId) => setState((s) => {
      const bill = s.bills.find((b) => b.id === billId);
      if (!bill || bill.status === "cancelled") return s;
      // a cancelled invoice puts its goods back on the shelf
      const out = bill.type === "invoice" ? moveStock(s.items, bill.lines, 1, { kind: "cancel", date: todayISO(), ref: bill.number, billId, partyId: bill.partyId }) : { items: s.items, moves: [] };
      return { ...s, items: out.items, stockMoves: withMoves(s, out.moves), bills: s.bills.map((b) => (b.id === billId ? { ...b, status: "cancelled" } : b)) };
    }),

    stockIn: ({ date, partyId, ref, note, lines }) => {
      const at = new Date().toISOString();
      const good = lines.filter((l) => l.itemId && l.qty > 0);
      setState((s) => {
        const moves: StockMove[] = [];
        const items = s.items.map((it) => {
          const mine = good.filter((l) => l.itemId === it.id);
          if (!mine.length) return it;
          const qty = mine.reduce((a, l) => a + l.qty, 0);
          const cost = [...mine].reverse().find((l) => l.cost && l.cost > 0)?.cost;
          mine.forEach((l) => moves.push({ id: uid("sm"), itemId: it.id, at, date, qty: l.qty, kind: "purchase", partyId, ref, note, cost: l.cost || undefined }));
          // receiving goods starts tracking an item that was not tracked yet
          return { ...it, stock: (it.stock ?? 0) + qty, ...(cost ? { cost } : {}) };
        });
        return { ...s, items, stockMoves: withMoves(s, moves) };
      });
      return new Set(good.map((l) => l.itemId)).size;
    },

    adjustStock: (itemId, counted, note) => setState((s) => {
      const it = s.items.find((i) => i.id === itemId);
      if (!it || !Number.isFinite(counted)) return s;
      const diff = counted - (it.stock ?? 0);
      const move: StockMove[] = diff ? [{ id: uid("sm"), itemId, at: new Date().toISOString(), date: todayISO(), qty: diff, kind: "adjust", note }] : [];
      return { ...s, items: s.items.map((i) => (i.id === itemId ? { ...i, stock: counted } : i)), stockMoves: withMoves(s, move) };
    }),

    addPayment: (p) => setState((s) => ({ ...s, payments: [{ ...p, id: uid("pay") }, ...s.payments] })),
    deletePayment: (id) => setState((s) => ({ ...s, payments: s.payments.filter((p) => p.id !== id) })),
    setEstStatus: (billId, status, lostReason) => setState((s) => ({ ...s, bills: s.bills.map((b) => (b.id === billId ? { ...b, estStatus: status, lostReason: status === "lost" ? lostReason : undefined } : b)) })),
    markSent: (billId) => setState((s) => ({ ...s, bills: s.bills.map((b) => (b.id === billId ? { ...b, sentAt: new Date().toISOString(), estStatus: b.type === "estimate" && (!b.estStatus || b.estStatus === "draft") ? "sent" : b.estStatus } : b)) })),
    logReminder: (r) => setState((s) => ({ ...s, reminders: [{ ...r, id: uid("rm"), at: new Date().toISOString() }, ...s.reminders] })),
    patchParty: (id, patch) => setState((s) => ({ ...s, parties: s.parties.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),

    upsertItem: (item) => setState((s) => {
      const old = s.items.find((i) => i.id === item.id);
      const diff = (item.stock ?? 0) - (old?.stock ?? 0);
      // typing a new stock figure in the item form is a correction: keep it in the history
      const move: StockMove[] = item.stock !== undefined && diff ? [{ id: uid("sm"), itemId: item.id, at: new Date().toISOString(), date: todayISO(), qty: diff, kind: "adjust", note: old?.stock === undefined ? "Opening stock" : "Edited in item list" }] : [];
      return { ...s, stockMoves: withMoves(s, move), items: old ? s.items.map((i) => (i.id === item.id ? item : i)) : [item, ...s.items] };
    }),

    deleteItem: (id) => setState((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) })),

    importItems: (list) => {
      setState((s) => {
        const bySku = new Map(s.items.map((i) => [i.sku.toUpperCase(), i]));
        list.forEach((it) => {
          const ex = bySku.get(it.sku.toUpperCase());
          // empty cells in the sheet keep what the item already has
          const given = Object.fromEntries(Object.entries(it).filter(([, v]) => v !== undefined)) as Partial<Item>;
          bySku.set(it.sku.toUpperCase(), ex ? { ...ex, ...given, id: ex.id, aliases: ex.aliases } : it);
        });
        return { ...s, items: [...bySku.values()] };
      });
      return list.length;
    },

    upsertParty: (p) => setState((s) => ({
      ...s, parties: s.parties.some((x) => x.id === p.id) ? s.parties.map((x) => (x.id === p.id ? p : x)) : [p, ...s.parties],
    })),

    updateBusiness: (b) => setState((s) => ({ ...s, business: { ...s.business, ...b } })),
    addMember: (m) => setState((s) => ({ ...s, members: [...s.members, m] })),
    removeMember: (id) => setState((s) => ({ ...s, members: s.members.filter((m) => m.id !== id) })),

    startShop: (next) => {
      first.current = false;
      setState((s) => ({ ...next, business: { ...next.business, plan: s.business.plan } }));
    },

    reset: () => {
      try { localStorage.removeItem(KEY); } catch {}
      setState(seedState());
    },
  }), [state, ready, cloud, mapDoc]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStore must be used inside StoreProvider");
  return c;
}

export { uid };
