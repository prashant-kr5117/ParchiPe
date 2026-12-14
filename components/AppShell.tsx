"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  BarChart3, Bell, BookOpen, Eye, Languages, Lightbulb, Lock, ShieldCheck, ClipboardList, FileText, Home, LoaderCircle, LogOut, MoreHorizontal, Package, Plug, Plus, Receipt, ScanLine, Search, Settings, Users, X, Boxes } from "lucide-react";
import { Logo } from "./Logo";
import { Avatar, cls } from "./ui";
import { planById } from "@/lib/plans";
import { useStore } from "@/lib/store";
import { LANGS, t, type Key } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { ledgers } from "@/lib/ledger";
import { todayISO } from "@/lib/seed";
import { can, pageAllowed } from "@/lib/roles";
import { tx } from "@/lib/tx";

type Link_ = { href: string; key: Key; icon: typeof Home; badge?: "review" | "udhaar" };

const NAV: { group: Key; links: Link_[] }[] = [
  { group: "work", links: [
    { href: "/app", key: "dashboard", icon: Home },
    { href: "/app/capture", key: "capture", icon: ScanLine },
    { href: "/app/bills", key: "bills", icon: Receipt },
    { href: "/app/estimates", key: "estimates", icon: ClipboardList },
    { href: "/app/documents", key: "documents", icon: FileText, badge: "review" },
  ] },
  { group: "money", links: [
    { href: "/app/udhaar", key: "udhaar", icon: BookOpen, badge: "udhaar" },
    { href: "/app/parties", key: "customers", icon: Users },
  ] },
  { group: "records", links: [
    { href: "/app/items", key: "items", icon: Package },
    { href: "/app/stock", key: "stock", icon: Boxes },
    { href: "/app/reports", key: "reports", icon: BarChart3 },
    { href: "/app/insights", key: "insights", icon: Lightbulb },
    { href: "/app/integrations", key: "integrations", icon: Plug },
    { href: "/app/settings", key: "settings", icon: Settings },
    { href: "/app/security", key: "security", icon: ShieldCheck },
  ] },
];

const TABS: { href: string; key: Key; icon: typeof Home }[] = [
  { href: "/app", key: "dashboard", icon: Home },
  { href: "/app/bills", key: "bills", icon: Receipt },
  { href: "/app/capture", key: "scan", icon: ScanLine },
  { href: "/app/udhaar", key: "udhaarShort", icon: BookOpen },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { state, ready, setLang, cloud, logout, tryRole } = useStore();
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const lang = state.lang;
  const reviewCount = state.docs.filter((d) => d.status === "review").length;
  const overdue = useMemo(() => [...ledgers(state, todayISO()).values()].filter((l) => l.overdue > 0).length, [state]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return [
      ...state.parties.filter((p) => p.name.toLowerCase().includes(s) || (p.phone ?? "").replace(/\D/g, "").includes(s.replace(/\D/g, "") || "~"))
        .slice(0, 4).map((p) => ({ href: `/app/parties/${p.id}`, label: p.name, sub: `Customer${p.phone ? " · " + p.phone : ""}` })),
      ...state.bills.filter((b) => b.number.toLowerCase().includes(s))
        .slice(0, 4).map((b) => ({ href: `/app/bills/${b.id}`, label: b.number, sub: state.parties.find((p) => p.id === b.partyId)?.name ?? "" })),
      ...state.items.filter((i) => i.name.toLowerCase().includes(s) || i.sku.toLowerCase().includes(s) || (i.nameHi ?? "").includes(q.trim()) || i.aliases.some((a) => a.toLowerCase().includes(s)))
        .slice(0, 4).map((i) => ({ href: `/app/items?q=${encodeURIComponent(i.sku)}`, label: i.name, sub: `Item · ${i.sku}` })),
    ];
  }, [q, state]);

  const isActive = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));
  const badge = (b?: Link_["badge"]) => (b === "review" ? reviewCount : b === "udhaar" ? overdue : 0);
  const saved = cloud.on ? ({ idle: "Saved online", saving: "Saving…", saved: "Saved online", error: "Not saved: check internet" })[cloud.status] : "Saved on this device";
  const owner = cloud.name ?? state.members.find((m) => m.role === cloud.role)?.name ?? state.members[0]?.name ?? "Owner";
  const role = cloud.role;
  const writer = can(role, "edit");
  const allowedHere = pageAllowed(role, path);

  // sign out by itself after no use (Security → Sign out when not in use)
  const lockMins = state.business.autoLockMins ?? 0;
  useEffect(() => {
    if (!lockMins) return;
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const t = setInterval(async () => {
      if (Date.now() - last > lockMins * 60_000) { clearInterval(t); await logout(); router.push("/login?idle=1"); }
    }, 30_000);
    return () => { clearInterval(t); evs.forEach((e) => window.removeEventListener(e, touch)); };
  }, [lockMins, logout, router]);

  if (path === "/app/welcome") {
    return <div className="min-h-dvh bg-soft">{ready ? children : <div className="grid place-items-center py-32 text-mute"><LoaderCircle className="animate-spin" /></div>}</div>;
  }

  const searchBox = (
    <div className="relative w-full">
      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
      <input id="global-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(lang, "search")} autoComplete="off"
        className="w-full h-11 pl-10 pr-3 rounded-xl bg-soft border border-transparent focus:border-teal focus:bg-white outline-none text-[15px]" />
      {results.length > 0 && (
        <div className="absolute top-13 left-0 right-0 bg-white border border-line rounded-2xl shadow-pop overflow-hidden z-50">
          {results.map((r, i) => (
            <button key={i} onClick={() => { setQ(""); setSearching(false); router.push(r.href); }} className="w-full text-left px-4 py-3 hover:bg-soft border-b border-line last:border-0">
              <p className="text-[15px] font-semibold truncate">{r.label}</p><p className="text-xs text-mute truncate">{r.sub}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const langToggle = (
    <label className="relative flex items-center rounded-xl bg-soft h-10 pl-3 pr-2 text-sm font-semibold" title="Language">
      <Languages size={16} className="text-mute" />
      <select id="app-lang" aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="appearance-none bg-transparent pl-2 pr-1 h-full outline-none cursor-pointer">
        {LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </label>
  );

  const navList = (onPick?: () => void) => NAV.map((g) => (
    <div key={g.group} className="mt-4 first:mt-3">
      <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-mute/70">{t(lang, g.group)}</p>
      {g.links.filter((l) => pageAllowed(role, l.href)).map((l) => {
        const n = badge(l.badge);
        return (
          <Link key={l.href} href={l.href} onClick={onPick}
            className={cls("flex items-center gap-3 px-3 h-10 rounded-xl text-[15px] font-medium transition-colors", isActive(l.href) ? "bg-teal-50 text-teal-dark font-semibold" : "text-ink/80 hover:bg-soft hover:text-ink")}>
            <l.icon size={19} strokeWidth={isActive(l.href) ? 2.2 : 1.9} />
            <span className="flex-1 truncate">{t(lang, l.key)}</span>
            {n > 0 && <span className={cls("text-[11px] font-bold rounded-full px-2 py-0.5", l.badge === "udhaar" ? "bg-bad text-white" : "bg-amber-400 text-navy")}>{n}</span>}
          </Link>
        );
      })}
    </div>
  ));

  return (
    <div className="min-h-dvh">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 w-[260px] bg-white border-r border-line no-print">
        <div className="px-5 h-16 flex items-center"><Link href="/app"><Logo /></Link></div>
        <div className={cls("px-3", !writer && "hidden")}>
          <Link href="/app/capture" className="flex items-center justify-center gap-2 h-11 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark shadow-[0_1px_2px_rgb(14_147_132/0.3)]"><ScanLine size={18} />{t(lang, "capture")}</Link>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">{navList()}</nav>
        <Link href="/app/settings#plan" className="block m-3 p-3.5 rounded-xl border border-line hover:bg-soft">
          <div className="flex items-center gap-3">
            <Avatar name={owner} size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{state.business.name}</p>
              <p className="text-xs text-mute truncate">{role !== "Owner" ? `${role} · ` : ""}{planById(state.business.plan).name} plan · {saved}</p>
            </div>
          </div>
        </Link>
      </aside>

      <div className="lg:pl-[260px]">
        {/* top bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-line no-print">
          <div className="h-16 px-4 sm:px-6 flex items-center gap-3 max-w-[1280px] mx-auto">
            <Link href="/app" className="lg:hidden min-w-0 flex-1 flex items-center gap-2.5">
              <Logo size={30} />
            </Link>
            <div className="hidden lg:block flex-1 max-w-lg">{searchBox}</div>
            <div className="hidden lg:block flex-1" />
            <button onClick={() => setSearching(true)} className="lg:hidden size-10 grid place-items-center rounded-xl hover:bg-soft" aria-label="Search"><Search size={20} /></button>
            <div className="hidden sm:block">{langToggle}</div>
            <Link href="/app/documents?status=review" className="relative size-10 grid place-items-center rounded-xl hover:bg-soft" aria-label={tx("{n} parchis waiting for your check", { n: reviewCount })}>
              <Bell size={20} />
              {reviewCount > 0 && <span className="absolute top-1 right-1 size-[18px] rounded-full bg-bad text-white text-[10px] font-bold grid place-items-center ring-2 ring-white">{reviewCount}</span>}
            </Link>
            <Link href="/app/bills/new" className={cls("hidden items-center gap-1.5 h-10 px-3.5 rounded-xl border border-line font-semibold text-sm hover:bg-soft", writer && "md:inline-flex")}><Plus size={16} />{t(lang, "newBill")}</Link>
            <button onClick={async () => { await logout(); router.push("/"); }} title={tx("Log out")} className="hidden lg:grid size-10 place-items-center rounded-xl hover:bg-soft text-mute" aria-label={tx("Log out")}><LogOut size={19} /></button>
          </div>
          {searching && (
            <div className="lg:hidden absolute inset-x-0 top-0 h-16 bg-white px-3 flex items-center gap-2 border-b border-line">
              <div className="flex-1">{searchBox}</div>
              <button onClick={() => { setSearching(false); setQ(""); }} className="size-10 grid place-items-center rounded-xl hover:bg-soft" aria-label="Close search"><X size={20} /></button>
            </div>
          )}
        </header>

        <main className="px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-28 lg:pb-12 max-w-[1280px] mx-auto">
          {ready && !cloud.on && role !== "Owner" && (
            <div className="mb-4 rounded-xl bg-navy text-white px-4 py-2.5 text-sm flex items-center gap-3 no-print">
              <Eye size={16} /><span className="flex-1">Demo: you are seeing the app as <b>{role}</b>.</span>
              <button onClick={() => tryRole("Owner")} className="font-semibold underline">Back to owner</button>
            </div>
          )}
          {ready && !writer && (
            <div className="mb-4 rounded-xl bg-violet-50 text-violet px-4 py-2.5 text-sm font-semibold flex items-center gap-2 no-print"><Eye size={16} />View only: as {role} you can see and download everything, but not change it.</div>
          )}
          {ready ? (allowedHere ? <div className="fade-up" key={path}>{children}</div> : (
            <div className="max-w-md mx-auto text-center py-24">
              <span className="size-14 rounded-2xl bg-soft grid place-items-center mx-auto text-mute"><Lock size={26} /></span>
              <p className="text-xl font-bold mt-4">This page is not for your role</p>
              <p className="text-mute mt-1">You are logged in as {role}. Ask the shop owner if you need it.</p>
              <Link href="/app" className="inline-flex mt-5 h-11 px-5 items-center rounded-xl bg-teal text-white font-semibold">Go to Home</Link>
            </div>
          )) : <div className="grid place-items-center py-32 text-mute"><LoaderCircle className="animate-spin" /></div>}
        </main>
      </div>

      {/* phone bottom tabs */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-line no-print pb-safe">
        <div className={cls("grid h-16", writer ? "grid-cols-5" : "grid-cols-4")}>
          {TABS.filter((m) => writer || m.href !== "/app/capture").map((m) => {
            const on = isActive(m.href);
            if (m.href === "/app/capture") {
              return (
                <Link key={m.href} href={m.href} className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-teal-dark">
                  <span className="size-12 -mt-6 rounded-2xl bg-teal text-white grid place-items-center shadow-pop ring-4 ring-white"><ScanLine size={24} /></span>
                  {t(lang, m.key)}
                </Link>
              );
            }
            const n = m.href === "/app/udhaar" ? overdue : 0;
            return (
              <Link key={m.href} href={m.href} className={cls("relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold", on ? "text-teal-dark" : "text-mute")}>
                <m.icon size={22} strokeWidth={on ? 2.3 : 1.9} />
                <span className="truncate max-w-full px-1">{t(lang, m.key)}</span>
                {n > 0 && <span className="absolute top-2 left-1/2 ml-2 size-2 rounded-full bg-bad" />}
              </Link>
            );
          })}
          <button onClick={() => setMore(true)} className={cls("flex flex-col items-center justify-center gap-1 text-[11px] font-semibold", more ? "text-teal-dark" : "text-mute")}>
            <MoreHorizontal size={22} />{t(lang, "more")}
          </button>
        </div>
      </nav>

      {/* "More" sheet on phones */}
      {more && (
        <div className="lg:hidden fixed inset-0 z-50 bg-navy/40 backdrop-blur-[2px] flex items-end" onClick={() => setMore(false)}>
          <div className="fade-up w-full bg-white rounded-t-3xl max-h-[85vh] overflow-y-auto pb-safe" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line" />
            <div className="px-4 pt-3 pb-2 flex items-center gap-3">
              <Avatar name={owner} size={44} />
              <div className="min-w-0 flex-1">
                <p className="font-bold truncate">{state.business.name}</p>
                <p className="text-xs text-mute">{planById(state.business.plan).name} plan · {saved}</p>
              </div>
              {langToggle}
            </div>
            <nav className="px-3 pb-3">{navList(() => setMore(false))}</nav>
            <div className="px-4 pb-5">
              <button onClick={async () => { await logout(); router.push("/"); }} className="w-full h-12 rounded-xl border border-line font-semibold text-bad flex items-center justify-center gap-2"><LogOut size={18} />Log out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
