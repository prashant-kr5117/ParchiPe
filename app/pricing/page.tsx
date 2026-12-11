"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Check, Clock, Minus } from "lucide-react";
import { Logo } from "@/components/Logo";
import { COMPARE, PLANS, rupees, type Cell, type Plan } from "@/lib/plans";

type Billing = "monthly" | "yearly";

function Price({ p, billing }: { p: Plan; billing: Billing }) {
  if (p.monthly === null) return <p className="mt-4 text-[34px] font-extrabold">Custom</p>;
  if (p.monthly === 0) return <div className="mt-4"><p><span className="text-[38px] font-extrabold">₹0</span><span className="text-mute">/month</span></p><p className="text-sm text-mute h-5">Free for ever. No card needed.</p></div>;
  const yearly = billing === "yearly" && p.yearly !== null;
  const perMonth = yearly ? Math.round(p.yearly! / 12) : p.monthly;
  return (
    <div className="mt-4">
      <p>
        <span className="text-[38px] font-extrabold tnum">{rupees(perMonth)}</span>
        <span className="text-mute">/month{p.priceNote ? `, ${p.priceNote}` : ""}</span>
      </p>
      <p className="text-sm text-mute h-5">
        {yearly ? <>Billed {rupees(p.yearly!)} a year · <span className="text-ok font-semibold">save {rupees(p.monthly * 12 - p.yearly!)}</span></> : billing === "yearly" ? "Yearly price on request" : "Billed monthly. Prices exclude GST."}
      </p>
    </div>
  );
}

function CellView({ c }: { c: Cell }) {
  if (c === true) return <Check size={20} className="text-ok mx-auto" aria-label="Included" />;
  if (c === false) return <Minus size={18} className="text-line mx-auto" aria-label="Not included" />;
  if (typeof c === "object") return <span className="inline-flex items-center gap-1 text-xs font-semibold text-warn bg-warn-50 rounded-full px-2 py-0.5"><Clock size={12} />Coming soon</span>;
  return <span className="text-sm font-medium">{c}</span>;
}

export default function Pricing() {
  const [billing, setBilling] = useState<Billing>("monthly");

  return (
    <div className="bg-white text-ink min-h-dvh">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-line">
        <div className="max-w-[1200px] mx-auto px-5 h-16 flex items-center gap-6">
          <Link href="/" aria-label="ParchiPe home"><Logo /></Link>
          <nav className="hidden md:flex gap-6 text-[15px] font-medium text-mute">
            <Link href="/#how" className="hover:text-ink">How it works</Link>
            <Link href="/#features" className="hover:text-ink">Features</Link>
            <Link href="/pricing" className="text-ink">Pricing</Link>
          </nav>
          <div className="ml-auto flex gap-2">
            <Link href="/login" className="hidden sm:inline-flex items-center px-4 h-10 rounded-[10px] font-semibold hover:bg-soft">Log in</Link>
            <Link href="/login" className="inline-flex items-center px-4 h-10 rounded-[10px] font-semibold bg-navy text-white hover:bg-navy-2">Get started</Link>
          </div>
        </div>
      </header>

      <section className="max-w-[1200px] mx-auto px-5 pt-14 pb-8 text-center">
        <h1 className="text-[36px] sm:text-[48px] font-bold tracking-tight">Plans for every shop</h1>
        <p className="text-mute text-lg mt-3 max-w-2xl mx-auto">Every plan reads parchis and makes estimates and GST bills. Pick the one that fits your shop, and change it any time.</p>
        <div className="mt-8 inline-flex rounded-xl border border-line p-1 bg-soft" role="radiogroup" aria-label="Billing period">
          {(["monthly", "yearly"] as Billing[]).map((b) => (
            <button key={b} role="radio" aria-checked={billing === b} onClick={() => setBilling(b)}
              className={`px-5 h-10 rounded-lg font-semibold text-sm ${billing === b ? "bg-white shadow-sm text-ink" : "text-mute hover:text-ink"}`}>
              {b === "monthly" ? "Monthly" : <>Yearly <span className="text-ok">· 2 months free</span></>}
            </button>
          ))}
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {PLANS.map((p) => (
          <div key={p.id} className={`rounded-2xl border p-6 flex flex-col ${p.hot ? "border-teal ring-2 ring-teal/20" : "border-line"}`}>
            <div className="flex justify-between items-center">
              <p className="font-bold text-xl">{p.name}</p>
              {p.hot && <span className="text-xs font-semibold bg-teal-50 text-teal-dark rounded-full px-2.5 py-1">Most shops pick this</span>}
            </div>
            <p className="text-mute text-sm mt-1 min-h-10">{p.tagline}</p>
            <Price p={p} billing={billing} />
            <ul className="mt-5 space-y-2.5 flex-1">
              {p.highlights.map((h) => <li key={h} className="flex gap-2"><Check size={18} className="text-teal shrink-0 mt-0.5" />{h}</li>)}
            </ul>
            <Link href={`/login?plan=${p.id}`}
              className={`mt-6 w-full inline-flex justify-center items-center h-12 rounded-xl font-semibold ${p.hot ? "bg-teal text-white hover:bg-teal-dark" : "border border-line hover:bg-soft"}`}>
              {p.id === "free" ? "Start free" : `Start with ${p.name}`}
            </Link>
          </div>
        ))}
      </section>

      <section className="max-w-[1200px] mx-auto px-5 py-16">
        <h2 className="text-[28px] sm:text-[34px] font-bold tracking-tight">Compare every feature</h2>
        <p className="text-mute mt-1">What you get in each plan. Items marked “coming soon” join that plan when they launch, at no extra cost.</p>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-white">
              <tr className="border-b border-line">
                <th className="p-4 w-[32%] font-semibold text-mute text-sm">Feature</th>
                {PLANS.map((p) => (
                  <th key={p.id} className={`p-4 text-center ${p.hot ? "bg-teal-50" : ""}`}>
                    <p className="font-bold">{p.name}</p>
                    <p className="text-sm text-mute font-normal tnum">{p.monthly === null ? "Custom" : p.monthly === 0 ? "Free" : `${rupees(billing === "yearly" && p.yearly ? Math.round(p.yearly / 12) : p.monthly)}/mo`}</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((g) => (
                <Fragment key={g.title}>
                  <tr className="bg-soft"><td colSpan={5} className="px-4 py-2.5 text-sm font-bold">{g.title}</td></tr>
                  {g.rows.map((r) => (
                    <tr key={r.label} className="border-t border-line">
                      <td className="p-4"><p className="font-medium">{r.label}</p>{r.hint && <p className="text-xs text-mute mt-0.5">{r.hint}</p>}</td>
                      {r.cells.map((c, i) => <td key={i} className={`p-4 text-center ${PLANS[i].hot ? "bg-teal-50/40" : ""}`}><CellView c={c} /></td>)}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-soft border-t border-line">
        <div className="max-w-[900px] mx-auto px-5 py-14">
          <h2 className="text-[28px] font-bold tracking-tight">Billing questions</h2>
          <div className="mt-6 divide-y divide-line border-y border-line bg-white rounded-2xl px-5">
            {[
              ["How does Zoho Books sync work?", "On Professional and Enterprise, the shop owner taps Connect Zoho Books and signs in to their own Zoho account. Estimates then go to that Zoho Books organisation with the customer, HSN and GST, so the accountant can run financial reports there."],
              ["Can I change plans later?", "Yes. Upgrade or move down any time. Your bills, items and customers stay as they are."],
              ["Do prices include GST?", "No. 18% GST is added on the invoice, and you can claim it as input tax credit."],
              ["Is this the final price?", "These are early-customer prices and may change before launch."],
            ].map(([q, a]) => (
              <details key={q} className="py-4 group">
                <summary className="font-semibold cursor-pointer list-none flex justify-between gap-4">{q}<span className="text-mute group-open:rotate-45 transition-transform">+</span></summary>
                <p className="text-mute mt-2">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
