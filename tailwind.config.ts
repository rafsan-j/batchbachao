import type { Config } from "tailwindcss";

/**
 * BatchBachao v2 tokens — broadsheet paper / ink, one peach accent.
 * Report §4.4. No zinc / slate / neutral anywhere. Peach is the ONE accent:
 * primary dispatch action, clearance stamp ring, at-risk count chip, and
 * cutoff-missed rows on the dark board — always ink text on peach fills.
 * Green / red / amber are semantic only and always paired with a sign or word.
 */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        // Body / reading — Newsreader serif (editorial paper voice).
        sans: ["var(--font-newsreader)", "'Noto Serif Bengali'", "Georgia", "serif"],
        body: ["var(--font-newsreader)", "'Noto Serif Bengali'", "Georgia", "serif"],
        // Display — Fraunces, batch name + recovery figure ONLY.
        display: ["var(--font-fraunces)", "'Noto Serif Bengali'", "Georgia", "serif"],
        // Data — IBM Plex Mono, tabular-nums, all figures/labels/times.
        mono: ["var(--font-plex-mono)", "'Noto Sans Bengali'", "ui-monospace", "SFMono-Regular", "monospace"],
        // Bangla UI (small) — Hind Siliguri. Bangla display — Noto Serif Bengali.
        bangla: ["var(--font-hind)", "'Noto Sans Bengali'", "sans-serif"],
        banglaDisplay: ["var(--font-noto-serif-bengali)", "Georgia", "serif"],
      },
      colors: {
        paper: "#F3EDE0", // page ground — a touch deeper/yellower than the #F4F1EA default, a choice
        "paper-raised": "#FAF6EC", // docket / ticket surface
        "paper-sunk": "#E9E2D2", // recessed wells, map ground
        ink: "#1E1A16", // text, heavy rules, selected fill (never pure #000)
        "ink-muted": "#6B645A", // warm secondary text — AA on paper
        rule: "#D8D0BE", // hairlines, dotted leaders
        margin: "#B3261E", // margin line / stamp red (reuses the semantic red)
        peach: {
          DEFAULT: "#CB785D", // Burnt Peach — THE accent, <5% of pixels
          hover: "#B85F45",
        },
        good: "#1B6B3A", // positive / GO — always with a + sign or the word GO
        bad: "#B3261E", // negative / BLOCKED — always with a − sign or the word BLOCKED
        amber: "#9A6A00", // caution / HOLD on paper — dark enough for AA
        board: {
          DEFAULT: "#141311", // Solari board ground
          flap: "#F4EFE2", // flap ink
          top: "#232220", // flap top half (slightly lighter) + row hover
          track: "rgba(244,239,226,0.16)", // q10 bar track on the board
          dim: "rgba(244,239,226,0.62)", // secondary text on the board
        },
      },
      boxShadow: {
        // The single real shadow on the page (receipt-stack recipe, report §4.4):
        // the dark board only. Everything else is carried by rules.
        board: "0 4px 0 rgba(0,0,0,0.55), 0 10px 36px rgba(0,0,0,0.5)",
      },
    },
  },
  plugins: [],
};
export default config;
