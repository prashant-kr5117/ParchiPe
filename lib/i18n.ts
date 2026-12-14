import type { Lang } from "./types";

const dict = {
  dashboard: { en: "Home", hi: "होम" },
  udhaar: { en: "Udhaar khata", hi: "उधार खाता" },
  udhaarShort: { en: "Udhaar", hi: "उधार" },
  customers: { en: "Customers", hi: "ग्राहक" },
  more: { en: "More", hi: "और" },
  scan: { en: "Scan", hi: "स्कैन" },
  money: { en: "Money", hi: "पैसा" },
  capture: { en: "Scan parchi", hi: "पर्ची स्कैन करें" },
  documents: { en: "Scanned parchis", hi: "स्कैन की पर्चियाँ" },
  review: { en: "Review", hi: "जाँच" },
  bills: { en: "Bills", hi: "बिल" },
  estimates: { en: "Estimates", hi: "एस्टिमेट" },
  newBill: { en: "New bill", hi: "नया बिल" },
  items: { en: "Items", hi: "सामान" },
  parties: { en: "Customers", hi: "ग्राहक" },
  reports: { en: "Reports", hi: "रिपोर्ट" },
  insights: { en: "Insights", hi: "जानकारी" },
  security: { en: "Security", hi: "सुरक्षा" },
  settings: { en: "Settings", hi: "सेटिंग्स" },
  integrations: { en: "Integrations", hi: "इंटीग्रेशन" },
  work: { en: "Billing", hi: "बिलिंग" },
  records: { en: "Shop", hi: "दुकान" },
  account: { en: "Account", hi: "खाता" },
  search: { en: "Search bills, items, parties", hi: "बिल, सामान, पार्टी खोजें" },
  greeting: { en: "Good to see you", hi: "नमस्ते" },
  waiting: { en: "documents are waiting for your check", hi: "दस्तावेज़ आपकी जाँच का इंतज़ार कर रहे हैं" },
  awaiting: { en: "Awaiting review", hi: "जाँच बाकी" },
  received: { en: "Received", hi: "प्राप्त" },
  read: { en: "Read by AI", hi: "AI ने पढ़ा" },
  matched: { en: "Items matched", hi: "सामान मिलाया" },
  billed: { en: "Billed", hi: "बिल बना" },
} as const;

export type Key = keyof typeof dict;

export function t(lang: Lang, key: Key) {
  return dict[key][lang];
}
