# ParchiPe web (Phase 1 frontend prototype)

Photograph a handwritten or printed parchi, review the matched lines, and make an estimate or GST tax invoice. All data is managed in ParchiPe's own dashboard.

This is a **frontend prototype**: it runs with sample data saved in the browser (localStorage) and needs no backend. The AI reader is simulated. Item matching, GST maths, GSTIN checks, bill numbering and exports are real code.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:3000. Click **Try the demo** and log in with any 10-digit mobile number and any 6-digit code.

## Demo script (5 minutes)

1. **Dashboard** (`/app`): documents pipeline, sales, GST collected, items waiting for review.
2. **Documents → Ram General Store**: the review screen. Line 1 has a price ₹3 above your list, Surf Excel is written in BOX, and sugar is not in the item list.
3. Approve line 1, click **New item** on the sugar line, save it, then **Create tax invoice**.
4. The bill opens: print A4 or thermal, share on WhatsApp, or convert an estimate to a tax invoice.
5. **Items**: the sugar line's Hindi text is now saved as a learned match.
6. **Scan parchi**: try a sample or upload a photo to see the reading steps.
7. **Reports** and **Integrations**: GST summary, and Excel, Tally XML and JSON exports.

Reset everything from **Settings → Reset demo data**.

## Structure

```
app/
  page.tsx               landing page
  login/                 phone + OTP (demo)
  app/                   the product (sidebar layout)
    page.tsx             dashboard
    capture/             scan / upload a parchi
    review/[id]/         review extracted lines, then create a bill
    documents/  bills/  bills/new/  bills/[id]/
    items/  parties/  reports/  settings/  integrations/
components/              AppShell, BillDocument (printable), Parchi (sample slip), ui
lib/
  types.ts               data model
  store.tsx              demo store (one function per future API call)
  match.ts               item matching: alias → name (Hindi/English) → size → unit → price
  gst.ts                 GST totals, CGST/SGST vs IGST, GSTIN check digit, amount in words
  export.ts              CSV, Tally XML, image compression
  seed.ts, samples.ts    sample shop, items, parties, bills and parchis
```

## Moving to the real backend

Replace the functions in `lib/store.tsx` with API calls to the FastAPI service described in the ParchiPe architecture plan. `finishReading` is where the real AI extraction result arrives. Keep `lib/match.ts` and `lib/gst.ts` logic on the server too, so bills are always checked there.

Sample GST rates in `lib/seed.ts` are examples only. Confirm current rates before real use.
