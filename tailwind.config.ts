import type { Config } from "tailwindcss";

/**
 * BatchBachao v4 tokens — Solari Departure Board (report §7, Theme D).
 * Tokens copied exactly from §7. ONE accent: signal yellow #F6C12E —
 * the 6px top strip, the clock, the featured map route, the single PRINT
 * pill, and 2px selected-row rules only. Semantic colours are word-paired
 * only, never colour-alone, never row backgrounds. No shadows anywhere
 * except the flap tile drop shadow (in globals.css, not here).
 * Radius: board 18px, inner panels 6px, controls 6px, tiles 2.5px.
 */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        // Flap/display — Big Shoulders Display 800, uppercase only.
        display: ["var(--font-display)", "'Big Shoulders Display'", "sans-serif"],
        // UI/labels/body — Barlow Condensed 500/600.
        condensed: ["var(--font-condensed)", "'Barlow Condensed'", "sans-serif"],
        sans: ["var(--font-condensed)", "'Barlow Condensed'", "sans-serif"],
        // Money/table — IBM Plex Mono 500/600/700, tabular-nums.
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
        page: "#15171B", // page behind the board
        board: "#141518", // board ground
        panel: "#0A0A0B", // matte panel
        "board-panel": "#0B0C0E", // featured board panel
        ink: "#EDEBE4", // flap white — primary text
        sub: "#B9B7AE", // subtitle text
        muted: "#8E8C84", // muted text
        faint: "#6E6C66", // source / faintest text
        line: "#26272B", // gridlines / rules
        "board-line": "#23262C", // board panel border
        split: "#050506", // flap split line
        signal: "#F6C12E", // THE accent — strip, clock, featured route, PRINT pill
        ok: "#4ADE80", // on-time / GO — word-paired only
        late: "#FB7C3C", // delayed / HOLD — word-paired only
        cancel: "#FF433D", // cancelled / cutoff missed — word-paired only
      },
    },
  },
  plugins: [],
};
export default config;
