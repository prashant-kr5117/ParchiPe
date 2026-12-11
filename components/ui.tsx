"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect } from "react";
import type { MatchStatus } from "@/lib/types";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";

const variants: Record<Variant, string> = {
  primary: "bg-teal text-white hover:bg-teal-dark",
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
        "inline-flex items-center justify-center gap-2 rounded-[10px] px-4 min-h-[42px] text-[15px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap",
        variants[variant], className,
      )}
    />
  );
}

export function LinkButton({ href, variant = "primary", className, children }: { href: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cls("inline-flex items-center justify-center gap-2 rounded-[10px] px-4 min-h-[42px] text-[15px] font-semibold transition-colors whitespace-nowrap", variants[variant], className)}>
      {children}
    </Link>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cls("bg-white border border-line rounded-2xl", className)}>{children}</div>;
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight leading-tight">{title}</h1>
        {sub && <p className="text-mute mt-1 max-w-[70ch]">{sub}</p>}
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
    <span className="size-1.5 rounded-full bg-current" />{statusText[status]}
  </span>;
}

export function Pill({ tone = "teal", children }: { tone?: "teal" | "ok" | "warn" | "bad" | "gray" | "navy"; children: ReactNode }) {
  const t = { teal: "bg-teal-50 text-teal-dark", ok: "bg-ok-50 text-ok", warn: "bg-warn-50 text-warn", bad: "bg-bad-50 text-bad", gray: "bg-soft text-mute", navy: "bg-navy text-white" }[tone];
  return <span className={cls("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", t)}>{children}</span>;
}

export function Empty({ icon, title, sub, action }: { icon: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-14 px-6">
      <div className="mx-auto mb-3 size-12 rounded-2xl bg-soft grid place-items-center text-mute">{icon}</div>
      <p className="font-semibold">{title}</p>
      {sub && <p className="text-mute text-sm mt-1">{sub}</p>}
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
    <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-navy/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cls("bg-white rounded-2xl w-full max-h-[90vh] overflow-auto shadow-xl", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-line sticky top-0 bg-white">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="size-9 grid place-items-center rounded-lg hover:bg-soft"><X size={18} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="block text-xs text-mute mt-1">{hint}</span>}
    </label>
  );
}

export function Stat({ label, value, sub, tone = "navy", icon }: { label: string; value: string; sub?: string; tone?: "navy" | "teal" | "warn" | "bad" | "ok"; icon?: ReactNode }) {
  const top = { navy: "border-t-navy", teal: "border-t-teal", warn: "border-t-warn", bad: "border-t-bad", ok: "border-t-ok" }[tone];
  return (
    <Card className={cls("p-5 border-t-4", top)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-mute">{label}</p>
        {icon && <span className="text-mute">{icon}</span>}
      </div>
      <p className="text-[28px] font-bold tracking-tight mt-1 tnum whitespace-nowrap">{value}</p>
      {sub && <p className="text-sm text-mute mt-0.5">{sub}</p>}
    </Card>
  );
}

export function Toast({ msg, onDone }: { msg: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  if (!msg) return null;
  return <div role="status" className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-navy text-white px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg no-print">{msg}</div>;
}
