import type { Metadata } from "next";
import {
  Inter,
  IBM_Plex_Mono,
  Hind_Siliguri,
  Noto_Sans_Bengali,
} from "next/font/google";
import "./globals.css";

/**
 * v3 type system — dark Linear / Raycast console, 3 steps only:
 * - Inter (400/600) — ALL UI text. No serif display face anywhere.
 * - IBM Plex Mono (400/500/600, tabular-nums) — ALL figures, IDs, times.
 * - Hind Siliguri — Bangla UI. Noto Sans Bengali — Bangla display.
 * Bengali faces load with the `bengali` subset, so next/font emits
 * unicode-range U+0980–09FF for them and Latin pages don't pay for them.
 * display: swap everywhere.
 */
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-inter",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-plex-mono",
});
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-hind",
});
const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-noto-sans-bengali",
});

export const metadata: Metadata = {
  title: "BatchBachao — Depot Pre-Expiry Allocation OS",
  description:
    "AI Pre-Expiry Allocation & Return-Claim Prevention Engine for Bangladesh FMCG Distributors (Aethermind 2026 · UN SDG Target 12.3).",
  openGraph: {
    title: "BatchBachao — Depot Pre-Expiry Allocation OS",
    description:
      "Zero-migration pre-expiry allocation & return-claim prevention across all 8 Bangladesh divisions (UN SDG Target 12.3).",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plexMono.variable} ${hindSiliguri.variable} ${notoSansBengali.variable}`}
    >
      <body className="min-h-screen bg-base font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
