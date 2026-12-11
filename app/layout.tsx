import type { Metadata, Viewport } from "next";
import { Inter, Kalam, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-deva", display: "swap" });
const kalam = Kalam({ subsets: ["latin", "devanagari"], weight: ["400", "700"], variable: "--font-kalam", display: "swap" });

export const metadata: Metadata = {
  title: "ParchiPe · Parchi ki photo se pakka bill",
  description: "Photograph a handwritten or printed parchi and get a checked GST bill. Manage bills, items and customers in one place.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#13233f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${deva.variable} ${kalam.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
