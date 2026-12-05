import type { Metadata } from "next";
import {
  Fraunces,
  Hind_Siliguri,
  IBM_Plex_Mono,
  Newsreader,
  Noto_Serif_Bengali,
} from "next/font/google";
import "./globals.css";

/**
 * v2 type system (report §4.2):
 * - Fraunces — display, batch name + recovery figure ONLY.
 * - Newsreader — body / reading (rationale, audit prose, shock notes).
 * - IBM Plex Mono — ALL data: figures, IDs, times, labels (tabular-nums).
 * - Noto Serif Bengali — Bangla display (outlet/area names at larger sizes).
 * - Hind Siliguri — small Bangla UI.
 * Bengali faces load with the `bengali` subset, so next/font emits
 * unicode-range U+0980–09FF for them and Latin pages don't pay for them.
 * display: swap everywhere.
 */
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  display: "swap",
  variable: "--font-fraunces",
});
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-newsreader",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-plex-mono",
});
const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-noto-serif-bengali",
});
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-hind",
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
      className={`${fraunces.variable} ${newsreader.variable} ${plexMono.variable} ${notoSerifBengali.variable} ${hindSiliguri.variable}`}
    >
      <body className="min-h-screen bg-paper font-body text-ink antialiased">{children}</body>
    </html>
  );
}
