"use client";

import { useState } from "react";
import { Check, Clock, Download } from "lucide-react";
import { Button, Card, PageHeader, Pill, Toast } from "@/components/ui";
import { billsCSV, download, itemsCSV, tallyXML } from "@/lib/export";
import { useStore } from "@/lib/store";

type Integ = { name: string; what: string; how: string };

const PHASE2: Integ[] = [
  { name: "TallyPrime (live)", what: "Approved bills post as sales vouchers automatically.", how: "Small ParchiPe agent on the shop's PC talks to Tally's HTTP server (port 9000). No port is opened to the internet." },
  { name: "Zoho Books", what: "Estimates and invoices created in Zoho Books.", how: "Zoho Books API v3, OAuth sign-in, India data centre." },
  { name: "GST e-invoice (IRN + QR)", what: "One tap to get the IRN and signed QR on a tax invoice.", how: "Through a licensed GST Suvidha Provider (GSP) to the government IRP." },
  { name: "E-way bill", what: "Generate the e-way bill from the same invoice.", how: "Same GSP, enabled once per GSTIN." },
  { name: "WhatsApp Business", what: "Customers send a parchi photo on WhatsApp and get the bill back.", how: "Meta WhatsApp Business Cloud API with a verified business number." },
  { name: "Razorpay / UPI links", what: "Payment link on every bill, marked paid automatically.", how: "Razorpay payment links and webhooks." },
];

const PHASE3: Integ[] = [
  { name: "Busy and Marg", what: "Send bills to other popular desktop accounting software.", how: "File import first, agent later." },
  { name: "Google Drive backup", what: "Daily copy of bills and parchi photos to your Drive.", how: "Google Drive API." },
  { name: "GSTR-1 data", what: "Monthly sales data in the GSTR-1 format.", how: "Export, or filing through the GSP." },
  { name: "Open API and webhooks", what: "Connect ParchiPe to any software your business uses.", how: "REST API with keys per business." },
];

export default function Integrations() {
  const { state } = useStore();
  const [toast, setToast] = useState<string | null>(null);
  const [wanted, setWanted] = useState<string[]>([]);
  const invoices = state.bills.filter((b) => b.type === "invoice" && b.status === "final");

  const now = [
    { name: "Excel / CSV: bills", what: `All ${state.bills.length} bills with GST split.`, run: () => download("parchipe-bills.csv", billsCSV(state.bills, state.business, state.parties), "text/csv") },
    { name: "Excel / CSV: items", what: `Your ${state.items.length} items, with learned matches.`, run: () => download("parchipe-items.csv", itemsCSV(state.items), "text/csv") },
    { name: "Tally XML file", what: `${invoices.length} tax invoices as Tally sales vouchers. Import in Tally: Import → Transactions.`, run: () => download("parchipe-tally-vouchers.xml", tallyXML(state.bills, state.business, state.parties), "application/xml") },
    { name: "JSON backup", what: "Everything: bills, items, parties and settings.", run: () => download("parchipe-backup.json", JSON.stringify(state, null, 2), "application/json") },
  ];

  return (
    <div>
      <PageHeader title="Integrations" sub="ParchiPe works on its own: all your data lives here. Integrations only copy approved bills to other software, and they are optional." />

      <h2 className="font-bold text-lg flex items-center gap-2">Available now <Pill tone="ok">Phase 1</Pill></h2>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-3">
        {now.map((c) => (
          <Card key={c.name} className="p-5 flex flex-col">
            <p className="font-semibold flex items-center gap-2"><Check size={16} className="text-ok" />{c.name}</p>
            <p className="text-sm text-mute mt-1 flex-1">{c.what}</p>
            <Button variant="secondary" className="mt-4" onClick={() => { c.run(); setToast(`${c.name} downloaded`); }}><Download size={16} />Download</Button>
          </Card>
        ))}
      </div>
      <p className="text-xs text-mute mt-2">The Tally file is a draft format for testing: try it on a test company first. Ledgers named Sales, CGST, SGST, IGST and Round Off must exist in Tally.</p>

      {[["Coming next", "Phase 2", PHASE2], ["Later", "Phase 3", PHASE3]].map(([title, phase, list]) => (
        <section key={title as string} className="mt-10">
          <h2 className="font-bold text-lg flex items-center gap-2">{title as string} <Pill tone="gray">{phase as string}</Pill></h2>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-3">
            {(list as Integ[]).map((c) => (
              <Card key={c.name} className="p-5 flex flex-col">
                <p className="font-semibold flex items-center gap-2"><Clock size={16} className="text-mute" />{c.name}</p>
                <p className="text-sm mt-1">{c.what}</p>
                <p className="text-xs text-mute mt-2 flex-1">{c.how}</p>
                <Button variant={wanted.includes(c.name) ? "primary" : "secondary"} className="mt-4" onClick={() => {
                  setWanted((w) => (w.includes(c.name) ? w.filter((x) => x !== c.name) : [...w, c.name]));
                  setToast(wanted.includes(c.name) ? "Removed from your wishlist" : "Noted: we will tell you when it is ready (demo)");
                }}>{wanted.includes(c.name) ? <><Check size={16} />On your wishlist</> : "I want this"}</Button>
              </Card>
            ))}
          </div>
        </section>
      ))}
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
