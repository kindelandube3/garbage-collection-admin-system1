export const BRAND_CONFIG = {
  name: "KINVCFLOW",
  namePrefix: "KINV",
  nameAccent: "CFLOW",
  adminTitle: "KINVCFLOW Admin",
  tagline: "Intelligent Services. Cleaner Communities.",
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
    // Modern Azure palette
    bgMain: "#F3F6F9", // Cloud Grey
    bgSidebar: "#123B63", // Deep Azure
    surfacePrimary: "#FFFFFF", // Pure White
    surfaceElevated: "#EAF4FC", // Pale Azure
    surfaceHover: "#DCEBF9",
    primary: "#1769AA", // Primary Blue
    primaryHover: "#123B63", // Deep Azure
    primaryDeep: "#123B63",
    primarySoft: "#55A9E8", // Sky Blue
    accent: "#55A9E8",
    textMain: "#34495E", // Slate Text
    textSecondary: "#5A6F82",
    textMuted: "#7A8FA3",
    heading: "#123B63",
    border: "#D7E0E8", // Border Grey
    borderStrong: "#B9C9D6",
    warning: "#B7791F",
    error: "#C0392B",
    info: "#1769AA",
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
    card: "0 10px 30px -12px rgba(18, 59, 99, 0.16)",
    elevated: "0 18px 40px -16px rgba(18, 59, 99, 0.24)",
    activeGlow:
      "0 0 0 1px rgba(23, 105, 170, 0.3), 0 8px 24px -6px rgba(23, 105, 170, 0.22)",
    focusRing: "0 0 0 3px rgba(23, 105, 170, 0.25)",
  },
  transitions: {
    fast: "150ms cubic-bezier(0.2, 0.8, 0.2, 1)",
    normal: "220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
    slow: "360ms cubic-bezier(0.2, 0.8, 0.2, 1)",
  },
} as const;

export const BRAND_SWATCHES = [
  {
    name: "Deep Azure",
    token: "--color-sidebar",
    hex: THEME_TOKENS.colors.bgSidebar,
    usage: "Sidebar, headings & button hover",
  },
  {
    name: "Primary Blue",
    token: "--color-primary",
    hex: THEME_TOKENS.colors.primary,
    usage: "Primary actions, links & active nav",
  },
  {
    name: "Sky Blue",
    token: "--color-accent",
    hex: THEME_TOKENS.colors.accent,
    usage: "Highlights, accents & logo detail",
  },
  {
    name: "Pale Azure",
    token: "--color-surface-elevated",
    hex: THEME_TOKENS.colors.surfaceElevated,
    usage: "Selected rows, secondary buttons & dropdowns",
  },
  {
    name: "Cloud Grey",
    token: "--color-bg",
    hex: THEME_TOKENS.colors.bgMain,
    usage: "Main page background",
  },
  {
    name: "Pure White",
    token: "--color-surface",
    hex: THEME_TOKENS.colors.surfacePrimary,
    usage: "Cards, tables & panels",
  },
  {
    name: "Border Grey",
    token: "--color-border",
    hex: THEME_TOKENS.colors.border,
    usage: "Card outlines & table dividers",
  },
  {
    name: "Slate Text",
    token: "--color-text",
    hex: THEME_TOKENS.colors.textMain,
    usage: "Body text & labels",
  },
] as const;
