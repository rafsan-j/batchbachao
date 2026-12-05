import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-bengali)", "sans-serif"],
        display: ["var(--font-jakarta)", "var(--font-inter)", "var(--font-bengali)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      colors: {
        // Warm neutrals — the only greys in the app. No zinc / slate / neutral.
        canvas: "#FAF7F2", // page ground
        surface: "#FFFFFF", // cards, header, modals
        muted: "#F1EBE1", // fills, segmented controls, hover
        line: "#E5DDCF", // borders and dividers
        ink: "#211D19", // headings, primary text, dark surfaces
        grey: "#6B6259", // secondary text
        faint: "#8A8175", // metadata, captions
        // Brand — Burnt Peach (Agentman App Styleguide)
        primary: {
          DEFAULT: "#CB785D",
          hover: "#B85F45",
          soft: "#F9E9E2",
        },
        // Semantics — one colour per meaning, used by StatusBadge and the map/charts.
        success: { DEFAULT: "#047857", soft: "#ECFDF5", line: "#A7F3D0" },
        danger: { DEFAULT: "#DC2626", soft: "#FEF2F2", line: "#FECACA" },
        warning: { DEFAULT: "#D97706", soft: "#FFFBEB", line: "#FDE68A" },
        info: { DEFAULT: "#1D4ED8", soft: "#EFF6FF", line: "#BFDBFE" },
      },
    },
  },
  plugins: [],
};
export default config;
