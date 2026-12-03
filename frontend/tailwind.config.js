/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    screens: { sm: "640px", lg: "1024px", xl: "1280px" },
    extend: {
      // Every colour is a CSS variable from src/styles/tokens.css, so dark mode is a
      // single `data-theme="dark"` on <html>.
      colors: {
        paper: "var(--paper)",
        raised: "var(--paper-raised)",
        sunk: "var(--paper-sunk)",
        ink: {
          DEFAULT: "var(--ink)",
          soft: "var(--ink-soft)",
          faint: "var(--ink-faint)",
          "faint-text": "var(--ink-faint-text)",
        },
        rule: "var(--rule)",
        accent: {
          DEFAULT: "var(--accent)",
          strong: "var(--accent-strong)",
          soft: "var(--accent-soft)",
        },
        good: "var(--good)",
        ok: "var(--ok)",
        weak: "var(--weak)",
      },
      fontFamily: {
        serif: ["var(--font-serif)"],
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      // Type scale from the README: 13 / 15 / 17 / 21 / 28 / 40
      fontSize: {
        meta: ["13px", { lineHeight: "1.5" }],
        small: ["15px", { lineHeight: "1.55" }],
        body: ["17px", { lineHeight: "1.55" }],
        h3: ["21px", { lineHeight: "1.3" }],
        h2: ["28px", { lineHeight: "1.2" }],
        h1: ["40px", { lineHeight: "1.1" }],
      },
      borderRadius: { DEFAULT: "7px", card: "12px" },
      maxWidth: { reading: "680px" },
      boxShadow: {
        popover: "var(--shadow-popover)",
        raised: "var(--shadow-raised)",
        pressed: "var(--shadow-pressed)",
        well: "var(--shadow-well)",
        card: "var(--shadow-card)",
        "active-tab": "inset 0 -2px 0 var(--accent)",
      },
    },
  },
  plugins: [],
};
