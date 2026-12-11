"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import {
  BarChart3, Bell, ClipboardList, FileText, LayoutDashboard, LoaderCircle, LogOut, Menu, Package, Plug, Receipt, ScanLine, Search, Settings, Users, X,
} from "lucide-react";
import { Logo } from "./Logo";
import { cls } from "./ui";
import { planById } from "@/lib/plans";
import { useStore } from "@/lib/store";
import { t, type Key } from "@/lib/i18n";

const NAV: { group: Key; links: { href: string; key: Key; icon: typeof LayoutDashboard; badge?: "review" }[] }[] = [
  { group: "work", links: [
    { href: "/app", key: "dashboard", icon: LayoutDashboard },
    { href: "/app/capture", key: "capture", icon: ScanLine },
    { href: "/app/estimates", key: "estimates", icon: ClipboardList },
    { href: "/app/documents", key: "documents", icon: FileText, badge: "review" },
    { href: "/app/bills", key: "bills", icon: Receipt },
  ] },
  { group: "records", links: [
    { href: "/app/items", key: "items", icon: Package },
    { href: "/app/parties", key: "parties", icon: Users },
    { href: "/app/reports", key: "reports", icon: BarChart3 },
  ] },
  { group: "account", links: [
    { href: "/app/integrations", key: "integrations", icon: Plug },
    { href: "/app/settings", key: "settings", icon: Settings },
  ] },
];

const MOBILE: { href: string; key: Key; icon: typeof LayoutDashboard }[] = [
  { href: "/app", key: "dashboard", icon: LayoutDashboard },
  { href: "/app/estimates", key: "estimates", icon: ClipboardList },
  { href: "/app/capture", key: "capture", icon: ScanLine },
  { href: "/app/bills", key: "bills", icon: Receipt },
  { href: "/app/items", key: "items", icon: Package },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { state, ready, setLang, cloud, logout } = useStore();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const lang = state.lang;
  const reviewCount = state.docs.filter((d) => d.status === "review").length;

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return [
      ...state.bills.filter((b) => b.number.toLowerCase().includes(s) || state.parties.find((p) => p.id === b.partyId)?.name.toLowerCase().includes(s))
        .slice(0, 4).map((b) => ({ href: `/app/bills/${b.id}`, label: b.number, sub: state.parties.find((p) => p.id === b.partyId)?.name ?? "" })),
      ...state.items.filter((i) => i.name.toLowerCase().includes(s) || i.sku.toLowerCase().includes(s) || (i.nameHi ?? "").includes(q.trim()))
        .slice(0, 4).map((i) => ({ href: `/app/items?q=${encodeURIComponent(i.sku)}`, label: i.name, sub: `Item · ${i.sku}` })),
      ...state.parties.filter((p) => p.name.toLowerCase().includes(s)).slice(0, 3).map((p) => ({ href: `/app/parties?q=${encodeURIComponent(p.name)}`, label: p.name, sub: p.type })),
    ];
  }, [q, state]);

  const isActive = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

  const side = (
    <nav className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center justify-between">
        <Link href="/app" onClick={() => setOpen(false)}><Logo light /></Link>
        <button className="md:hidden text-white/80 size-9 grid place-items-center" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map((g) => (
          <div key={g.group} className="mt-4">
            <p className="px-3 mb-1 text-xs font-semibold text-white/50">{t(lang, g.group)}</p>
            {g.links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)}
                className={cls("flex items-center gap-3 px-3 h-11 rounded-xl text-[15px] font-medium transition-colors", isActive(l.href) ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/8 hover:text-white")}>
                <l.icon size={18} />
                <span className="flex-1 truncate">{t(lang, l.key)}</span>
                {l.badge && reviewCount > 0 && <span className="bg-amber-400 text-navy text-xs font-bold rounded-full px-2 py-0.5">{reviewCount}</span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <Link href="/app/settings#plan" className="block m-3 p-4 rounded-xl bg-white/8 text-white hover:bg-white/12">
        <p className="text-xs text-white/60">Your plan</p>
        <p className="text-sm font-semibold">{planById(state.business.plan).name}</p>
        <p className="text-xs text-teal mt-1">{state.business.plan === "enterprise" ? "See plan details" : "Compare or upgrade"}</p>
        <p className="text-[11px] text-white/50 mt-2">{cloud.on ? ({ idle: "Saved online", saving: "Saving…", saved: "Saved online", error: "Not saved: check internet" })[cloud.status] : "Saved in this browser only"}</p>
      </Link>
    </nav>
  );

  return (
    <div className="min-h-dvh bg-soft">
      <aside className="hidden md:block fixed inset-y-0 left-0 w-64 bg-navy no-print">{side}</aside>
      {open && (
        <div className="md:hidden fixed inset-0 z-40 bg-navy/50 no-print" onClick={() => setOpen(false)}>
          <aside className="w-72 h-full bg-navy" onClick={(e) => e.stopPropagation()}>{side}</aside>
        </div>
      )}

      <div className="md:pl-64">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-line no-print">
          <div className="h-16 px-4 sm:px-6 flex items-center gap-3">
            <button className="md:hidden size-10 grid place-items-center rounded-lg hover:bg-soft" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
              <input id="global-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(lang, "search")}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-soft border border-transparent focus:border-teal focus:bg-white outline-none text-[15px]" />
              {results.length > 0 && (
                <div className="absolute top-12 left-0 right-0 bg-white border border-line rounded-xl shadow-lg overflow-hidden">
                  {results.map((r, i) => (
                    <button key={i} onClick={() => { setQ(""); router.push(r.href); }} className="w-full text-left px-4 py-2.5 hover:bg-soft">
                      <p className="text-sm font-semibold truncate">{r.label}</p><p className="text-xs text-mute truncate">{r.sub}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="hidden lg:inline-flex text-xs font-semibold bg-amber-100 text-amber-800 rounded-full px-3 py-1">Demo · sample data</span>
            <div className="flex rounded-xl border border-line overflow-hidden text-sm font-semibold" role="group" aria-label="Language">
              <button onClick={() => setLang("en")} className={cls("px-3 h-9", lang === "en" ? "bg-navy text-white" : "hover:bg-soft")}>EN</button>
              <button onClick={() => setLang("hi")} className={cls("px-3 h-9", lang === "hi" ? "bg-navy text-white" : "hover:bg-soft")}>हि</button>
            </div>
            <Link href="/app/documents?status=review" className="relative size-10 grid place-items-center rounded-xl border border-line hover:bg-soft" aria-label={`${reviewCount} documents awaiting review`}>
              <Bell size={18} />
              {reviewCount > 0 && <span className="absolute -top-1 -right-1 size-5 rounded-full bg-bad text-white text-[11px] font-bold grid place-items-center">{reviewCount}</span>}
            </Link>
            <button onClick={async () => { await logout(); router.push("/"); }} title="Log out" className="hidden sm:grid size-10 place-items-center rounded-xl border border-line hover:bg-soft" aria-label="Log out"><LogOut size={18} /></button>
            <span className="size-10 rounded-xl bg-teal text-white grid place-items-center font-bold text-sm" title={state.members[0]?.name}>
              {state.members[0]?.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
            </span>
          </div>
        </header>

        <main className="px-4 sm:px-6 lg:px-8 py-6 pb-28 md:pb-10 max-w-[1280px] mx-auto">
          {ready ? children : <div className="grid place-items-center py-32 text-mute"><LoaderCircle className="animate-spin" /></div>}
        </main>
      </div>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-line grid grid-cols-5 no-print">
        {MOBILE.map((m) => (
          <Link key={m.href} href={m.href} className={cls("flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] font-medium", isActive(m.href) ? "text-teal" : "text-mute")}>
            {m.href === "/app/capture"
              ? <span className="size-11 -mt-5 rounded-2xl bg-teal text-white grid place-items-center shadow-lg"><m.icon size={22} /></span>
              : <m.icon size={20} />}
            <span className="truncate max-w-full px-1">{t(lang, m.key)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
