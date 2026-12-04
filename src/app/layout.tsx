import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700", "800"], display: "swap", variable: "--font-jakarta" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-mono" });
const bengali = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], display: "swap", variable: "--font-bengali" });

export const metadata: Metadata = {
  title: "BatchBachao — Depot Pre-Expiry Allocation OS",
  description: "AI Pre-Expiry Allocation & Return-Claim Prevention Engine for Bangladesh FMCG Distributors (Aethermind 2026 · UN SDG Target 12.3).",
  openGraph: {
    title: "BatchBachao — Depot Pre-Expiry Allocation OS",
    description: "Zero-migration pre-expiry allocation & return-claim prevention across all 8 Bangladesh divisions (UN SDG Target 12.3).",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} ${mono.variable} ${bengali.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
