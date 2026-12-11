import Link from "next/link";
import { ArrowRight, Camera, Check, FileSpreadsheet, Languages, MessageCircle, Package, Printer, Receipt, ScanLine, ShieldCheck, Sparkles, Store } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Parchi } from "@/components/Parchi";

const STEPS = [
  { icon: Camera, title: "Photo lo", en: "Capture", body: "Click a photo of any parchi: handwritten or printed, Hindi or English." },
  { icon: Sparkles, title: "AI padhega", en: "Read", body: "Every line, quantity and rate is read, with a confidence score on each." },
  { icon: Package, title: "Saman milega", en: "Match", body: "Each line is matched to your own item list by barcode, SKU, name and size." },
  { icon: Check, title: "Aap jaanch lo", en: "Review", body: "Only the unsure lines need your eye. Fix once and ParchiPe remembers." },
  { icon: Receipt, title: "Pakka bill", en: "Bill", body: "Estimate or GST tax invoice, ready to print or send on WhatsApp." },
];

const FEATURES = [
  { icon: Languages, title: "Hindi and English, even mixed", body: "Reads handwritten Devanagari and English on the same parchi, plus shop shorthand like kg, ली, बोरी and dz." },
  { icon: Receipt, title: "Kachcha to pakka in one tap", body: "Turn an estimate into a GST tax invoice. CGST, SGST or IGST is chosen from the customer's state." },
  { icon: ShieldCheck, title: "Maths checked before saving", body: "Quantity × rate, totals, round-off and GSTIN format are checked by code, not guessed." },
  { icon: Package, title: "Learns your items", body: "Every correction becomes a saved match, so the next parchi from that customer is faster." },
  { icon: Printer, title: "Print your way", body: "A4 PDF or a 2/3-inch thermal roll, with your logo, bank details and UPI ID." },
  { icon: FileSpreadsheet, title: "Your data, your dashboard", body: "Bills, items, customers and GST reports in one place. Export to Excel or Tally whenever you want." },
];

const WHO = ["Kirana and general stores", "Wholesalers and distributors", "Hardware and building material", "Pharma and medical stores", "Accountants handling many shops"];

const PLANS = [
  { name: "Basic", price: "₹1,499", per: "/month", items: ["Up to 200 documents a month", "3 users", "Scan, match and bill", "Excel, CSV, PDF exports"] },
  { name: "Professional", price: "₹4,999", per: "/month", items: ["Unlimited documents", "10 users", "Validation dashboard", "One accounting connection (phase 2)"], hot: true },
  { name: "Enterprise", price: "₹9,999+", per: "/month", items: ["Unlimited users and volume", "Custom rules and approvals", "Multiple integrations", "Priority support"] },
];

export default function Home() {
  return (
    <div className="bg-white text-ink">
      <div className="bg-navy text-white text-center text-sm py-2 px-4">ParchiPe is in development. Every screen uses sample data.</div>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-line">
        <div className="max-w-[1200px] mx-auto px-5 h-16 flex items-center gap-6">
          <Logo />
          <nav className="hidden md:flex gap-6 text-[15px] font-medium text-mute">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#pricing" className="hover:text-ink">Pricing</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
          </nav>
          <div className="ml-auto flex gap-2">
            <Link href="/login" className="hidden sm:inline-flex items-center px-4 h-10 rounded-[10px] font-semibold hover:bg-soft">Log in</Link>
            <Link href="/login" className="inline-flex items-center gap-2 px-4 h-10 rounded-[10px] font-semibold bg-navy text-white hover:bg-navy-2">Start free</Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(#eef3f8_1px,transparent_1px),linear-gradient(90deg,#eef3f8_1px,transparent_1px)] bg-[size:32px_32px] opacity-70" />
        <div className="relative max-w-[1200px] mx-auto px-5 py-14 lg:py-20 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 text-teal-dark px-3 py-1 text-sm font-semibold"><span className="size-2 rounded-full bg-teal" />Billing from a photo, made for Indian shops</span>
            <h1 className="mt-5 text-[40px] sm:text-[56px] font-extrabold leading-[1.02] tracking-tight">
              Parchi ki photo.<br /><span className="text-teal">Pakka bill</span> ready.
            </h1>
            <p className="mt-5 text-lg text-mute max-w-[52ch]">
              ParchiPe reads your handwritten or printed parchi, matches every line to your items and makes a checked GST bill. You only look at the lines it is unsure about.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex items-center gap-2 px-5 h-12 rounded-xl font-semibold bg-teal text-white hover:bg-teal-dark">Try the demo <ArrowRight size={18} /></Link>
              <a href="#how" className="inline-flex items-center gap-2 px-5 h-12 rounded-xl font-semibold border border-line bg-white hover:bg-soft">See how it works</a>
            </div>
            <dl className="mt-10 grid grid-cols-3 gap-4 max-w-lg">
              {[["Hindi + English", "on one parchi"], ["About 1 min", "photo to bill"], ["You approve", "every unsure line"]].map(([a, b]) => (
                <div key={a}><dt className="font-bold">{a}</dt><dd className="text-sm text-mute">{b}</dd></div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="-rotate-2 drop-shadow-xl"><Parchi sample="kirana" highlight={0} className="w-full h-auto" /></div>
              <div className="size-11 rounded-full bg-teal text-white grid place-items-center shadow-lg"><ArrowRight /></div>
              <div className="bg-white rounded-2xl border border-line shadow-xl p-4 text-[13px]">
                <div className="flex justify-between items-center"><span className="font-bold">Estimate</span><span className="text-xs bg-ok-50 text-ok font-semibold rounded-full px-2 py-0.5">4 of 7 exact</span></div>
                <p className="text-mute text-xs">Ram General Store</p>
                <div className="mt-3 space-y-2">
                  {[["Aashirvaad Atta 5 kg", "Price ₹3 higher", "warn"], ["Fortune Soyabean Oil 1 L", "Exact", "ok"], ["Parle-G 250 g", "Exact", "ok"], ["Tata Salt 1 kg", "Exact", "ok"], ["Sugar 50 kg bag", "Not in your items", "bad"]].map(([n, s, tone]) => (
                    <div key={n} className="flex items-center justify-between gap-2 border-b border-line pb-1.5">
                      <span className="truncate font-medium">{n}</span>
                      <span className={`shrink-0 text-[11px] font-semibold ${tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : "text-bad"}`}>{s}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-between font-bold"><span>Parchi total</span><span>₹29,738</span></div>
              </div>
            </div>
            <p className="text-xs text-mute mt-3 text-center">Sample parchi and bill</p>
          </div>
        </div>
      </section>

      <section id="how" className="bg-soft border-y border-line">
        <div className="max-w-[1200px] mx-auto px-5 py-16">
          <p className="text-teal font-semibold">How it works</p>
          <h2 className="text-[32px] sm:text-[40px] font-bold tracking-tight leading-tight mt-1">From a paper parchi to a pakka bill in five steps</h2>
          <ol className="mt-10 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.en} className="bg-white rounded-2xl border border-line p-5">
                <div className="flex items-center gap-3">
                  <span className="size-10 rounded-xl bg-teal-50 text-teal grid place-items-center"><s.icon size={20} /></span>
                  <span className="text-sm text-mute font-semibold">Step {i + 1}</span>
                </div>
                <p className="mt-4 font-bold text-lg">{s.title}</p>
                <p className="text-sm text-teal-dark font-semibold">{s.en}</p>
                <p className="text-[15px] text-mute mt-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="max-w-[1200px] mx-auto px-5 py-16">
        <h2 className="text-[32px] sm:text-[40px] font-bold tracking-tight leading-tight max-w-[22ch]">Everything a shop needs to bill from paper</h2>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <span className="size-11 rounded-xl bg-navy text-white grid place-items-center"><f.icon size={20} /></span>
              <p className="mt-4 font-bold text-lg">{f.title}</p>
              <p className="text-mute mt-1">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-navy text-white">
        <div className="max-w-[1200px] mx-auto px-5 py-16 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-[32px] sm:text-[40px] font-bold tracking-tight leading-tight">Built for the way Bharat bills</h2>
            <p className="text-white/70 mt-3 text-lg">No typing, no training, no new accounting software to learn. If your staff can take a photo, they can use ParchiPe.</p>
            <ul className="mt-6 grid sm:grid-cols-2 gap-3">
              {WHO.map((w) => <li key={w} className="flex gap-2 items-start"><Store size={18} className="text-teal mt-0.5 shrink-0" />{w}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 p-6">
            <p className="font-semibold flex items-center gap-2"><MessageCircle size={18} className="text-teal" />Coming next</p>
            <p className="text-white/70 mt-2">Send a parchi photo on WhatsApp and get the bill back. GST e-invoice and e-way bill in one tap. Live posting to Tally and Zoho Books.</p>
            <p className="text-white/50 text-sm mt-4">These are planned for phase 2. Today you can export to Excel and Tally XML.</p>
          </div>
        </div>
      </section>

      <section id="pricing" className="max-w-[1200px] mx-auto px-5 py-16">
        <h2 className="text-[32px] sm:text-[40px] font-bold tracking-tight">Simple monthly plans</h2>
        <p className="text-mute mt-2">Indicative prices for early customers. Final prices may change before launch.</p>
        <div className="mt-8 grid md:grid-cols-3 gap-5">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-2xl border p-6 ${p.hot ? "border-teal ring-2 ring-teal/20" : "border-line"}`}>
              <div className="flex justify-between items-center"><p className="font-bold text-lg">{p.name}</p>{p.hot && <span className="text-xs font-semibold bg-teal-50 text-teal-dark rounded-full px-2 py-0.5">Most shops</span>}</div>
              <p className="mt-3"><span className="text-[36px] font-extrabold">{p.price}</span><span className="text-mute">{p.per}</span></p>
              <ul className="mt-5 space-y-2">{p.items.map((i) => <li key={i} className="flex gap-2"><Check size={18} className="text-teal shrink-0 mt-0.5" />{i}</li>)}</ul>
              <Link href="/login" className={`mt-6 w-full inline-flex justify-center items-center h-11 rounded-xl font-semibold ${p.hot ? "bg-teal text-white hover:bg-teal-dark" : "border border-line hover:bg-soft"}`}>Start with {p.name}</Link>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="bg-soft border-t border-line">
        <div className="max-w-[900px] mx-auto px-5 py-16">
          <h2 className="text-[32px] font-bold tracking-tight">Questions shops ask</h2>
          <div className="mt-6 divide-y divide-line border-y border-line bg-white rounded-2xl px-5">
            {[
              ["Can it read bad handwriting?", "Usually, yes. When it is not sure about a line, it marks it in amber or red and asks you. Nothing unsure goes on the bill without your check."],
              ["Do I need Tally or other software?", "No. ParchiPe keeps all your bills, items and customers itself. If you use Tally or Zoho, you can export to them."],
              ["Is the bill GST-ready?", "Yes. It carries GSTIN, HSN, place of supply and the right CGST, SGST or IGST split. E-invoice and e-way bill are coming in phase 2."],
              ["Where is my data kept?", "In India, and only your business can see it. You can export everything at any time."],
            ].map(([q, a]) => (
              <details key={q} className="py-4 group">
                <summary className="font-semibold cursor-pointer list-none flex justify-between gap-4">{q}<span className="text-teal group-open:rotate-45 transition-transform text-xl leading-none">+</span></summary>
                <p className="text-mute mt-2">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-5 py-16 text-center">
        <ScanLine size={36} className="mx-auto text-teal" />
        <h2 className="text-[32px] sm:text-[40px] font-bold tracking-tight mt-3">Make today&apos;s first bill from a photo</h2>
        <Link href="/login" className="mt-6 inline-flex items-center gap-2 px-6 h-12 rounded-xl font-semibold bg-teal text-white hover:bg-teal-dark">Try the demo <ArrowRight size={18} /></Link>
      </section>

      <footer className="bg-navy text-white/70">
        <div className="max-w-[1200px] mx-auto px-5 py-10 flex flex-wrap gap-6 justify-between items-center">
          <Logo light />
          <p className="text-sm">ParchiPe by VectorWave Technologies · Capture. Match. Verify. Bill.</p>
        </div>
      </footer>
    </div>
  );
}
