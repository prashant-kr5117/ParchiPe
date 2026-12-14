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
  stock: { en: "Stock", hi: "स्टॉक" },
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

/** Languages offered. Menus and the WhatsApp reminder are translated; other screens fall back to English. */
export const LANGS: { id: Lang; name: string; en: string }[] = [
  { id: "en", name: "English", en: "English" },
  { id: "hi", name: "हिंदी", en: "Hindi" },
  { id: "gu", name: "ગુજરાતી", en: "Gujarati" },
  { id: "mr", name: "मराठी", en: "Marathi" },
  { id: "pa", name: "ਪੰਜਾਬੀ", en: "Punjabi" },
  { id: "bn", name: "বাংলা", en: "Bengali" },
  { id: "ta", name: "தமிழ்", en: "Tamil" },
  { id: "te", name: "తెలుగు", en: "Telugu" },
  { id: "kn", name: "ಕನ್ನಡ", en: "Kannada" },
];

type Other = Exclude<Lang, "en" | "hi">;
const more: Record<Other, Partial<Record<Key, string>>> = {
  gu: { dashboard: "હોમ", udhaar: "ઉધાર ખાતું", udhaarShort: "ઉધાર", customers: "ગ્રાહકો", parties: "ગ્રાહકો", more: "વધુ", scan: "સ્કેન", money: "પૈસા", capture: "પરચી સ્કેન કરો", documents: "સ્કેન કરેલી પરચીઓ", bills: "બિલ", estimates: "એસ્ટિમેટ", newBill: "નવું બિલ", items: "માલ", stock: "સ્ટોક", reports: "રિપોર્ટ", insights: "માહિતી", security: "સુરક્ષા", settings: "સેટિંગ્સ", integrations: "ઇન્ટિગ્રેશન", work: "બિલિંગ", records: "દુકાન", search: "બિલ, માલ, ગ્રાહક શોધો" },
  mr: { dashboard: "होम", udhaar: "उधारी खाते", udhaarShort: "उधारी", customers: "ग्राहक", parties: "ग्राहक", more: "अधिक", scan: "स्कॅन", money: "पैसे", capture: "पावती स्कॅन करा", documents: "स्कॅन केलेल्या पावत्या", bills: "बिले", estimates: "अंदाजपत्रक", newBill: "नवीन बिल", items: "माल", stock: "स्टॉक", reports: "अहवाल", insights: "माहिती", security: "सुरक्षा", settings: "सेटिंग्ज", integrations: "इंटिग्रेशन", work: "बिलिंग", records: "दुकान", search: "बिल, माल, ग्राहक शोधा" },
  pa: { dashboard: "ਹੋਮ", udhaar: "ਉਧਾਰ ਖਾਤਾ", udhaarShort: "ਉਧਾਰ", customers: "ਗਾਹਕ", parties: "ਗਾਹਕ", more: "ਹੋਰ", scan: "ਸਕੈਨ", money: "ਪੈਸਾ", capture: "ਪਰਚੀ ਸਕੈਨ ਕਰੋ", documents: "ਸਕੈਨ ਕੀਤੀਆਂ ਪਰਚੀਆਂ", bills: "ਬਿੱਲ", estimates: "ਐਸਟੀਮੇਟ", newBill: "ਨਵਾਂ ਬਿੱਲ", items: "ਸਾਮਾਨ", stock: "ਸਟਾਕ", reports: "ਰਿਪੋਰਟ", insights: "ਜਾਣਕਾਰੀ", security: "ਸੁਰੱਖਿਆ", settings: "ਸੈਟਿੰਗਾਂ", integrations: "ਇੰਟੀਗ੍ਰੇਸ਼ਨ", work: "ਬਿਲਿੰਗ", records: "ਦੁਕਾਨ", search: "ਬਿੱਲ, ਸਾਮਾਨ, ਗਾਹਕ ਲੱਭੋ" },
  bn: { dashboard: "হোম", udhaar: "বাকি খাতা", udhaarShort: "বাকি", customers: "গ্রাহক", parties: "গ্রাহক", more: "আরও", scan: "স্ক্যান", money: "টাকা", capture: "পরচি স্ক্যান করুন", documents: "স্ক্যান করা পরচি", bills: "বিল", estimates: "এস্টিমেট", newBill: "নতুন বিল", items: "মাল", stock: "স্টক", reports: "রিপোর্ট", insights: "তথ্য", security: "সুরক্ষা", settings: "সেটিংস", integrations: "ইন্টিগ্রেশন", work: "বিলিং", records: "দোকান", search: "বিল, মাল, গ্রাহক খুঁজুন" },
  ta: { dashboard: "முகப்பு", udhaar: "கடன் கணக்கு", udhaarShort: "கடன்", customers: "வாடிக்கையாளர்கள்", parties: "வாடிக்கையாளர்கள்", more: "மேலும்", scan: "ஸ்கேன்", money: "பணம்", capture: "சீட்டை ஸ்கேன் செய்", documents: "ஸ்கேன் செய்த சீட்டுகள்", bills: "பில்கள்", estimates: "மதிப்பீடுகள்", newBill: "புதிய பில்", items: "பொருட்கள்", stock: "இருப்பு", reports: "அறிக்கைகள்", insights: "தகவல்", security: "பாதுகாப்பு", settings: "அமைப்புகள்", integrations: "இணைப்புகள்", work: "பில்லிங்", records: "கடை", search: "பில், பொருள், வாடிக்கையாளர் தேடு" },
  te: { dashboard: "హోమ్", udhaar: "అప్పు ఖాతా", udhaarShort: "అప్పు", customers: "కస్టమర్లు", parties: "కస్టమర్లు", more: "మరిన్ని", scan: "స్కాన్", money: "డబ్బు", capture: "చీటీ స్కాన్ చేయండి", documents: "స్కాన్ చేసిన చీటీలు", bills: "బిల్లులు", estimates: "అంచనాలు", newBill: "కొత్త బిల్లు", items: "సరుకులు", stock: "స్టాక్", reports: "రిపోర్టులు", insights: "సమాచారం", security: "భద్రత", settings: "సెట్టింగ్‌లు", integrations: "ఇంటిగ్రేషన్లు", work: "బిల్లింగ్", records: "షాపు", search: "బిల్లు, సరుకు, కస్టమర్ వెతకండి" },
  kn: { dashboard: "ಮುಖಪುಟ", udhaar: "ಸಾಲದ ಖಾತೆ", udhaarShort: "ಸಾಲ", customers: "ಗ್ರಾಹಕರು", parties: "ಗ್ರಾಹಕರು", more: "ಇನ್ನಷ್ಟು", scan: "ಸ್ಕ್ಯಾನ್", money: "ಹಣ", capture: "ಚೀಟಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ", documents: "ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ಚೀಟಿಗಳು", bills: "ಬಿಲ್‌ಗಳು", estimates: "ಅಂದಾಜುಗಳು", newBill: "ಹೊಸ ಬಿಲ್", items: "ಸರಕು", stock: "ಸ್ಟಾಕ್", reports: "ವರದಿಗಳು", insights: "ಮಾಹಿತಿ", security: "ಭದ್ರತೆ", settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು", integrations: "ಸಂಯೋಜನೆಗಳು", work: "ಬಿಲ್ಲಿಂಗ್", records: "ಅಂಗಡಿ", search: "ಬಿಲ್, ಸರಕು, ಗ್ರಾಹಕ ಹುಡುಕಿ" },
};

export function t(lang: Lang, key: Key) {
  if (lang === "en" || lang === "hi") return dict[key][lang];
  return more[lang]?.[key] ?? dict[key].en;
}

/** Words in the WhatsApp message that goes with a bill. */
export const BILL_WORDS: Record<Lang, { inv: string; est: string; total: string; paid: string; bal: string; pay: string; thanks: string }> = {
  en: { inv: "Tax invoice", est: "Estimate", total: "Total", paid: "Paid", bal: "Balance", pay: "Pay by UPI", thanks: "Thank you!" },
  hi: { inv: "टैक्स इनवॉइस", est: "एस्टिमेट", total: "कुल", paid: "जमा", bal: "बाकी", pay: "UPI से भुगतान करें", thanks: "धन्यवाद!" },
  gu: { inv: "ટેક્સ ઇન્વૉઇસ", est: "એસ્ટિમેટ", total: "કુલ", paid: "ચૂકવેલ", bal: "બાકી", pay: "UPI થી ચૂકવો", thanks: "આભાર!" },
  mr: { inv: "टॅक्स इनव्हॉइस", est: "अंदाजपत्रक", total: "एकूण", paid: "भरलेले", bal: "बाकी", pay: "UPI ने भरा", thanks: "धन्यवाद!" },
  pa: { inv: "ਟੈਕਸ ਇਨਵੌਇਸ", est: "ਐਸਟੀਮੇਟ", total: "ਕੁੱਲ", paid: "ਜਮ੍ਹਾ", bal: "ਬਾਕੀ", pay: "UPI ਨਾਲ ਭੁਗਤਾਨ ਕਰੋ", thanks: "ਧੰਨਵਾਦ!" },
  bn: { inv: "ট্যাক্স ইনভয়েস", est: "এস্টিমেট", total: "মোট", paid: "জমা", bal: "বাকি", pay: "UPI দিয়ে পেমেন্ট করুন", thanks: "ধন্যবাদ!" },
  ta: { inv: "வரி விலைப்பட்டியல்", est: "மதிப்பீடு", total: "மொத்தம்", paid: "செலுத்தியது", bal: "நிலுவை", pay: "UPI மூலம் செலுத்துங்கள்", thanks: "நன்றி!" },
  te: { inv: "ట్యాక్స్ ఇన్వాయిస్", est: "అంచనా", total: "మొత్తం", paid: "చెల్లించినది", bal: "బాకీ", pay: "UPI ద్వారా చెల్లించండి", thanks: "ధన్యవాదాలు!" },
  kn: { inv: "ತೆರಿಗೆ ಇನ್‌ವಾಯ್ಸ್", est: "ಅಂದಾಜು", total: "ಒಟ್ಟು", paid: "ಪಾವತಿಸಿದ್ದು", bal: "ಬಾಕಿ", pay: "UPI ಮೂಲಕ ಪಾವತಿಸಿ", thanks: "ಧನ್ಯವಾದಗಳು!" },
};
