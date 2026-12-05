import type { Config } from "tailwindcss";

/**
 * BatchBachao v3 tokens — dark Linear / Raycast-style operations console.
 * One near-monochrome base (#0A0B0D / #101214 / #EDEDEF / #8A8F98) + one
 * signal colour: Burnt Peach #CB785D, used ONLY for the primary dispatch
 * action and the cutoff-missed signal (<5% of pixels). Status colours are
 * semantic only, carried as 8px dots + the word, never as row backgrounds.
 * Hairlines (#1E2023) carry structure; there are NO drop shadows.
 * Radius 8–12px for panels, 8px for controls.
 */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        // UI — Inter, weights 400/600 only (3-step type scale, §REDESIGN.md).
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        // Data — IBM Plex Mono, tabular-nums, ALL figures / IDs / times.
        mono: [
          "var(--font-plex-mono)",
          "'Noto Sans Bengali'",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
        // Bangla UI — Hind Siliguri. Bangla display — Noto Sans Bengali.
        bangla: ["var(--font-hind)", "'Noto Sans Bengali'", "sans-serif"],
        banglaDisplay: ["var(--font-noto-sans-bengali)", "'Hind Siliguri'", "sans-serif"],
      },
      colors: {
        base: "#0A0B0D", // page ground
        panel: "#101214", // panel ground
        "panel-raised": "#16191D", // hover / raised panel
        "panel-sunk": "#0D0F11", // recessed wells, tracks
        ink: "#EDEDEF", // primary text (near-white, never pure #FFF on fills)
        "ink-dim": "#C6C9CE", // secondary text on dark
        muted: "#8A8F98", // labels, meta — AA on #101214 at 11px+
        faint: "#6B7078", // timestamps, footnotes
        line: "#1E2023", // hairlines
        "line-strong": "#2A2E33", // stronger hairlines, control borders
        peach: {
          DEFAULT: "#CB785D", // THE accent — primary dispatch action + cutoff-missed signal only
          hover: "#B85F45",
        },
        good: "#3FB27F", // dispatched / GO — dot + word only
        amber: "#D9A514", // waiting / HOLD — dot + word only
        bad: "#E5484D", // exception / BLOCKED — dot + word only
        flap: {
          top: "#1B1E22", // split-flap tile, top half (slightly lighter)
          bottom: "#101214", // split-flap tile, bottom half
          ink: "#EDEDEF", // flap characters
          dim: "#8A8F98", // secondary text on the board
          track: "rgba(237,237,239,0.14)", // q10 bar track
        },
      },
    },
  },
  plugins: [],
};
export default config;
