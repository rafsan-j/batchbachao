import type { Metadata } from "next";
import {
  Oswald,
  Barlow_Condensed,
  IBM_Plex_Mono,
  Hind_Siliguri,
  Noto_Sans_Bengali,
} from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";

/**
 * v4 type system — Solari Departure Board (report §7):
 * - Oswald 600/700 — flap characters + non-flap titles, uppercase only.
 *   (Spec said Big Shoulders Display 800, but Next 15.5.29's bundled
 *   next/font/google list does NOT contain Big Shoulders Display —
 *   verified against the package's font-data.json, where Oswald,
 *   Barlow Condensed and Fraunces ARE present. Vercel failed the v4
 *   build with "Unknown font `Big Shoulders Display`". Oswald is the
 *   closest condensed display face in the list. No ৳ glyph in this
 *   face — the Taka sign is always set in IBM Plex Mono outside
 *   the tiles.)
 * - Barlow Condensed 500/600 — all UI labels and body text.
 * - IBM Plex Mono 500/600/700, tabular-nums — ALL money and table data.
 * - Hind Siliguri — Bangla UI. Noto Sans Bengali — Bangla display.
 * Bengali faces load with the `bengali` subset, so next/font emits
 * unicode-range U+0980–09FF for them and Latin pages don't pay for them.
 * display: swap everywhere.
 */
const oswald = Oswald({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-display",
});
const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--font-condensed",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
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
      className={`${oswald.variable} ${barlowCondensed.variable} ${plexMono.variable} ${hindSiliguri.variable} ${notoSansBengali.variable}`}
    >
      <body className="min-h-screen bg-page font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
