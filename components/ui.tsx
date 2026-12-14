"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect } from "react";
import type { MatchStatus } from "@/lib/types";
import { tx, txNode } from "@/lib/tx";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";

const variants: Record<Variant, string> = {
  primary: "bg-teal text-white hover:bg-teal-dark shadow-[0_1px_2px_rgb(14_147_132/0.3)]",
  dark: "bg-navy text-white hover:bg-navy-2",
  secondary: "bg-white text-ink border border-line hover:bg-soft",
  ghost: "text-ink hover:bg-soft",
  danger: "bg-white text-bad border border-line hover:bg-bad-50",
};

export function cls(...c: (string | false | undefined | null)[]) {
  return c.filter(Boolean).join(" ");
}

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...p}
      className={cls(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 min-h-[44px] text-[15px] font-semibold transition-colors active:scale-[.98] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap",
        variants[variant], className,
      )}
    />
  );
}

export function LinkButton({ href, variant = "primary", className, children }: { href: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cls("inline-flex items-center justify-center gap-2 rounded-xl px-4 min-h-[44px] text-[15px] font-semibold transition-colors active:scale-[.98] whitespace-nowrap", variants[variant], className)}>
      {children}
    </Link>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cls("bg-white border border-line/80 rounded-2xl shadow-card", className)}>{children}</div>;
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 sm:mb-6">
      <div className="min-w-0">
        <h1 className="text-[24px] sm:text-[30px] font-bold tracking-tight leading-tight">{txNode(title)}</h1>
        {sub && <p className="text-mute mt-1 max-w-[70ch] text-[15px]">{txNode(sub)}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const statusStyle: Record<MatchStatus, string> = {
  exact: "bg-ok-50 text-ok",
  possible: "bg-warn-50 text-warn",
  unmatched: "bg-bad-50 text-bad",
};
const statusText: Record<MatchStatus, string> = { exact: "Exact match", possible: "Needs a look", unmatched: "Not matched" };

export function MatchBadge({ status }: { status: MatchStatus }) {
  return <span className={cls("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", statusStyle[status])}>
    <span className="size-1.5 rounded-full bg-current" />{tx(statusText[status])}
  </span>;
}

export function Pill({ tone = "teal", children }: { tone?: "teal" | "ok" | "warn" | "bad" | "gray" | "navy" | "violet"; children: ReactNode }) {
  const t = { teal: "bg-teal-50 text-teal-dark", ok: "bg-ok-50 text-ok", warn: "bg-warn-50 text-warn", bad: "bg-bad-50 text-bad", gray: "bg-soft text-mute", navy: "bg-navy text-white", violet: "bg-violet-50 text-violet" }[tone];
  return <span className={cls("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", t)}>{txNode(children)}</span>;
}

export function Empty({ icon, title, sub, action }: { icon: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-14 px-6">
      <div className="mx-auto mb-3 size-12 rounded-2xl bg-soft grid place-items-center text-mute">{icon}</div>
      <p className="font-semibold">{txNode(title)}</p>
      {sub && <p className="text-mute text-sm mt-1">{txNode(sub)}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-navy/40 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cls("fade-up bg-white rounded-t-3xl sm:rounded-2xl w-full max-h-[92vh] overflow-auto shadow-pop pb-safe", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-line sticky top-0 bg-white z-10">
          <h2 className="text-lg font-bold">{txNode(title)}</h2>
          <button onClick={onClose} aria-label="Close" className="size-9 grid place-items-center rounded-lg hover:bg-soft"><X size={18} /></button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{txNode(label)}</span>
      {children}
      {hint && <span className="block text-xs text-mute mt-1">{txNode(hint)}</span>}
    </label>
  );
}

export function Stat({ label, value, sub, tone = "navy", icon, href }: { label: string; value: string; sub?: ReactNode; tone?: "navy" | "teal" | "warn" | "bad" | "ok" | "violet"; icon?: ReactNode; href?: string }) {
  const chip = { navy: "bg-soft text-navy", teal: "bg-teal-50 text-teal-dark", warn: "bg-warn-50 text-warn", bad: "bg-bad-50 text-bad", ok: "bg-ok-50 text-ok", violet: "bg-violet-50 text-violet" }[tone];
  const body = (
    <Card className={cls("p-4 sm:p-5 h-full", href && "hover:border-teal/40 transition-colors")}>
      <div className="flex items-center gap-2.5">
        {icon && <span className={cls("size-8 rounded-lg grid place-items-center shrink-0", chip)}>{icon}</span>}
        <p className="text-[13px] sm:text-sm font-semibold text-mute leading-tight">{txNode(label)}</p>
      </div>
      <p className="text-[22px] sm:text-[26px] font-bold tracking-tight mt-2.5 tnum whitespace-nowrap">{value}</p>
      {sub && <p className="text-[13px] text-mute mt-0.5">{txNode(sub)}</p>}
    </Card>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

/** Row of choice chips (filters, tabs). */
export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange(v: NoInfer<T>): void; options: { v: NoInfer<T>; label: ReactNode }[] }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
      {options.map((o) => <button key={o.v} type="button" data-on={value === o.v} onClick={() => onChange(o.v)} className="chip">{txNode(o.label)}</button>)}
    </div>
  );
}

export function Avatar({ name, tone = "teal", size = 40 }: { name: string; tone?: "teal" | "warn" | "bad" | "violet" | "navy"; size?: number }) {
  const c = { teal: "bg-teal-50 text-teal-dark", warn: "bg-warn-50 text-warn", bad: "bg-bad-50 text-bad", violet: "bg-violet-50 text-violet", navy: "bg-navy text-white" }[tone];
  const letters = name.replace(/[^\p{L}\s]/gu, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
  return <span className={cls("rounded-xl grid place-items-center font-bold shrink-0", c)} style={{ width: size, height: size, fontSize: size * 0.36 }}>{letters}</span>;
}

export function Toast({ msg, onDone }: { msg: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  if (!msg) return null;
  return <div role="status" className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-navy text-white px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg no-print">{tx(msg)}</div>;
}
