export const BRAND_CONFIG = {
  name: "invcflow",
  namePrefix: "invc",
  nameAccent: "flow",
  adminTitle: "invcflow Admin",
  tagline: "Smarter Waste Management. Cleaner Communities.",
  assets: {
    logoSvg: "/brand/logo.svg",
    logoOnDarkSvg: "/brand/logo-on-dark.svg",
    iconSvg: "/brand/icon.svg",
    iconOnDarkSvg: "/brand/icon-on-dark.svg",
    heroTruckPhoto: "/images/hero-collection-truck.jpg",
    loginScenePhoto: "/images/login-operations-scene.jpg",
  },
} as const;

export const THEME_TOKENS = {
  colors: {
    // Ocean Environmental palette
    bgMain: "#F4F1E8", // Natural Sand
    bgSidebar: "#123B50", // Deep Ocean
    surfacePrimary: "#FFFFFF", // White
    surfaceElevated: "#D9EEF0", // Mist
    surfaceHover: "#C9E6E9",
    primary: "#087E8B", // Ocean Teal
    primaryHover: "#123B50", // Deep Ocean
    primaryDeep: "#123B50",
    primarySoft: "#42B7C5", // Aqua Blue
    accent: "#42B7C5",
    textMain: "#26343B", // Charcoal
    textSecondary: "#4F6068",
    textMuted: "#6E7F87",
    heading: "#123B50",
    border: "#DCE5E8", // Border Grey
    borderStrong: "#C2D2D6",
    warning: "#B7791F",
    error: "#C0392B",
    info: "#087E8B",
  },
  typography: {
    sans: "var(--font-inter), Inter, system-ui, -apple-system, sans-serif",
    mono: "var(--font-jetbrains-mono), 'JetBrains Mono', ui-monospace, monospace",
  },
  radii: {
    sm: "0.5rem",
    md: "0.75rem",
    lg: "1rem",
    xl: "1.25rem",
    full: "9999px",
  },
  shadows: {
    card: "0 10px 30px -12px rgba(18, 59, 80, 0.16)",
    elevated: "0 18px 40px -16px rgba(18, 59, 80, 0.24)",
    activeGlow:
      "0 0 0 1px rgba(8, 126, 139, 0.3), 0 8px 24px -6px rgba(8, 126, 139, 0.22)",
    focusRing: "0 0 0 3px rgba(8, 126, 139, 0.25)",
  },
  transitions: {
    fast: "150ms cubic-bezier(0.2, 0.8, 0.2, 1)",
    normal: "220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
    slow: "360ms cubic-bezier(0.2, 0.8, 0.2, 1)",
  },
} as const;

export const BRAND_SWATCHES = [
  {
    name: "Deep Ocean",
    token: "--color-sidebar",
    hex: THEME_TOKENS.colors.bgSidebar,
    usage: "Sidebar, headings & button hover",
  },
  {
    name: "Ocean Teal",
    token: "--color-primary",
    hex: THEME_TOKENS.colors.primary,
    usage: "Primary actions, links & active nav",
  },
  {
    name: "Aqua Blue",
    token: "--color-accent",
    hex: THEME_TOKENS.colors.accent,
    usage: "Highlights, accents & logo detail",
  },
  {
    name: "Mist",
    token: "--color-surface-elevated",
    hex: THEME_TOKENS.colors.surfaceElevated,
    usage: "Selected rows, secondary buttons & dropdowns",
  },
  {
    name: "Natural Sand",
    token: "--color-bg",
    hex: THEME_TOKENS.colors.bgMain,
    usage: "Main page background",
  },
  {
    name: "White",
    token: "--color-surface",
    hex: THEME_TOKENS.colors.surfacePrimary,
    usage: "Cards, tables & panels",
  },
  {
    name: "Charcoal",
    token: "--color-text",
    hex: THEME_TOKENS.colors.textMain,
    usage: "Body text & labels",
  },
  {
    name: "Border Grey",
    token: "--color-border",
    hex: THEME_TOKENS.colors.border,
    usage: "Card outlines & table dividers",
  },
] as const;
