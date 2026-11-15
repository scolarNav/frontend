import type { Config } from "tailwindcss";

/**
 * ScolarNav design tokens.
 * Colour (brand v3, Nov 2026): plum structure, orange accent, lilac-tinted surfaces, four semantic pairs.
 * The older token names (forest, navy, brass, indigo, surface, rule) are kept so existing markup works, but they
 * now resolve to brand v3 colours.
 * Everything in the UI should come from these tokens; do not add arbitrary values in markup.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Surfaces: a faint lilac page, a deeper lilac for sunken areas. Lilac chips still read on the page.
        paper: "#FFFFFF",
        surface: "#FAF6FB", // page background
        "surface-2": "#EFE6F2", // sunken areas, hover on white, skeletons
        "paper-alt": "#F7F1F9",
        // Text
        ink: "#0F172A",
        "ink-soft": "#334155",
        slate: "#5b6b80", // secondary text, 5.3:1 on white, 4.9:1 on surface
        // Lines
        rule: "#E7DEEA", // decorative dividers
        "rule-strong": "#CFC2D4",
        control: "#7c8ba0", // edges of inputs and checkboxes, 3.5:1 on white
        // Older names, now brand v3: forest = plum (primary buttons, links, focus), navy = plum, brass = orange,
        // indigo = lilac. Prefer plum / brand / lilac in new markup.
        forest: "#3A0B3D", // white text 15:1
        "forest-light": "#52194F", // hover
        "forest-soft": "#F3EAF6",
        brass: "#FF6600",
        "brass-light": "#FF8533",
        navy: "#3A0B3D",
        "navy-soft": "#52194F",
        "navy-raised": "#6A2A6D",
        indigo: "#F3EAF6",
        // Brand v3 (Nov 2026). brand: general buttons and emphasised words. ember: footer buttons.
        // plum: hero and footer backgrounds. White on brand is 2.9:1, so keep it to bold or large text.
        brand: { DEFAULT: "#FF6600", deep: "#E05500" }, // brand on plum 5.8:1
        ember: { DEFAULT: "#DB2F15", deep: "#B8240E" }, // white text 4.7:1
        plum: { DEFAULT: "#3A0B3D", soft: "#52194F" }, // white text 15:1
        lilac: "#F3EAF6", // soft plum tint for tags and chips; plum text on it is 13:1
        alert: "#b91c1c",
        // Semantic pairs: DEFAULT for text and icons, soft for backgrounds
        ok: { DEFAULT: "#15803d", soft: "#f0fdf4" },
        warn: { DEFAULT: "#92400e", soft: "#fffbeb" },
        danger: { DEFAULT: "#b91c1c", soft: "#fef2f2" },
        info: { DEFAULT: "#1d4ed8", soft: "#eff6ff" },
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        body: ["var(--font-body)", "sans-serif"],
        // Brand v3: Bricolage Grotesque for hero text, Garet for every button (falls back to the body font).
        hero: ["var(--font-hero)", "var(--font-body)", "sans-serif"],
        button: ["Garet", "var(--font-body)", "sans-serif"],
        // One interface family: "mono" stays so older markup keeps working, but renders in the body font
        // with tabular numerals (see globals.css).
        mono: ["var(--font-body)", "sans-serif"],
      },
      boxShadow: {
        card: "none",
        "card-hover": "none",
        // Two levels only: raised (menus) and overlay (dialogs).
        raised: "0 4px 16px rgba(15,23,42,0.10)",
        overlay: "0 16px 48px rgba(15,23,42,0.20)",
        "focus-ring": "0 0 0 3px rgba(58,11,61,0.25)",
        btn: "none",
      },
      borderRadius: {
        none: "0px",
        sm: "4px",
        DEFAULT: "6px",
        md: "8px", // inputs and buttons
        lg: "10px",
        xl: "12px", // cards
        "2xl": "16px", // dialogs
        full: "9999px",
      },
      backgroundImage: {
        // Soft brand-orange light behind the hero deadline cards.
        "brand-glow": "radial-gradient(closest-side, rgba(255,102,0,0.7), rgba(255,102,0,0.25) 55%, rgba(255,102,0,0))",
      },
      minHeight: { touch: "44px" },
      minWidth: { table: "40rem" },
      gridTemplateColumns: { detail: "minmax(0,1fr) 20rem", footer: "1.5fr 1fr 1fr", workspace: "13rem minmax(0,1fr)" },
      transitionDuration: { "150": "150ms" },
      keyframes: {
        "soft-pulse": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.5" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "rise-in": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        indeterminate: { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(350%)" } },
      },
      animation: {
        "soft-pulse": "soft-pulse 1.4s ease-in-out infinite",
        "fade-in": "fade-in 150ms ease-out both",
        "rise-in": "rise-in 220ms ease-out both",
        indeterminate: "indeterminate 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
