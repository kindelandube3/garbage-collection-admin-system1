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
    // Graphite, Silver & Frosted White palette
    bgMain: "#F7FAFD", // Frosted White
    bgSidebar: "#171D26", // Graphite
    surfacePrimary: "#FFFFFF", // Pure White
    surfaceElevated: "#D5E1EF", // Soft Silver
    surfaceHover: "#C5D4E6",
    primary: "#171D26", // Graphite
    primaryHover: "#242D38", // Dark Graphite
    primaryDeep: "#242D38", // Dark Graphite
    primarySoft: "#394657", // Slate Grey
    accent: "#8294A9", // Metallic Silver
    textMain: "#242D38", // Dark Graphite
    textSecondary: "#718096", // Muted Text
    textMuted: "#8294A9", // Metallic Silver
    heading: "#171D26", // Graphite
    border: "#D5E1EF", // Soft Silver
    borderStrong: "#8294A9", // Metallic Silver
    borderSubtle: "rgba(255, 255, 255, 0.35)",
    warning: "#B7791F",
    error: "#C0392B",
    info: "#394657",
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
    card: "0 8px 32px rgba(23, 29, 38, 0.07)",
    elevated: "0 18px 42px -12px rgba(23, 29, 38, 0.14)",
    activeGlow:
      "0 0 0 1px rgba(130, 148, 169, 0.35), 0 8px 24px -6px rgba(23, 29, 38, 0.26)",
    focusRing: "0 0 0 3px rgba(130, 148, 169, 0.36)",
  },
  transitions: {
    fast: "160ms cubic-bezier(0.22, 1, 0.36, 1)",
    normal: "240ms cubic-bezier(0.22, 1, 0.36, 1)",
    slow: "380ms cubic-bezier(0.22, 1, 0.36, 1)",
  },
} as const;

export const BRAND_SWATCHES = [
  {
    name: "Graphite",
    token: "--color-sidebar",
    hex: THEME_TOKENS.colors.bgSidebar,
    usage: "Sidebar, headings & primary actions",
  },
  {
    name: "Dark Graphite",
    token: "--color-primary-hover",
    hex: THEME_TOKENS.colors.primaryHover,
    usage: "Body text & primary hover states",
  },
  {
    name: "Slate Grey",
    token: "--color-primary-soft",
    hex: THEME_TOKENS.colors.primarySoft,
    usage: "Active states, accents & focus borders",
  },
  {
    name: "Metallic Silver",
    token: "--color-accent",
    hex: THEME_TOKENS.colors.accent,
    usage: "Secondary highlights, icons & strong dividers",
  },
  {
    name: "Soft Silver",
    token: "--color-surface-elevated",
    hex: THEME_TOKENS.colors.surfaceElevated,
    usage: "Elevated surfaces, hover rows & subtle borders",
  },
  {
    name: "Frosted White",
    token: "--color-bg",
    hex: THEME_TOKENS.colors.bgMain,
    usage: "Main page background & frosted topbar",
  },
  {
    name: "Pure White",
    token: "--color-surface",
    hex: THEME_TOKENS.colors.surfacePrimary,
    usage: "Glass card base, inputs & modals",
  },
  {
    name: "Muted Text",
    token: "--color-text-muted",
    hex: THEME_TOKENS.colors.textSecondary,
    usage: "Secondary copy, labels & table metadata",
  },
] as const;
