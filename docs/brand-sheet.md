# invcflow — One-Page Brand Sheet

## 1. Brand Identity
- **Product Name:** **invcflow** *(Admin System: invcflow Admin)*
- **Tagline:** *"Smarter Waste Management. Cleaner Communities."*
- **Positioning:** A premium environmental technology platform for municipal, government and private waste operators — combining smart collection operations, fleet management, customer billing and community service.

## 2. Logo System
- **Symbol Concept:** An abstract leaf integrated with a flowing circular orbit. The two open arcs represent the continuous collection cycle, while the leaf inside expresses sustainability and cleaner communities. The mark is geometric and scalable, with no recycling clipart or bin imagery.
- **Asset Files:**
  - Full horizontal wordmark (light background): [`public/brand/logo.svg`](../public/brand/logo.svg)
  - Full horizontal wordmark (dark background): [`public/brand/logo-on-dark.svg`](../public/brand/logo-on-dark.svg)
  - Compact symbol icon: [`public/brand/icon.svg`](../public/brand/icon.svg)
  - Compact symbol icon (dark background): [`public/brand/icon-on-dark.svg`](../public/brand/icon-on-dark.svg)
  - Browser favicon: [`src/app/icon.svg`](../src/app/icon.svg)
  - Reusable React component: [`src/components/BrandLogo.tsx`](../src/components/BrandLogo.tsx) (`variant="full" | "compact" | "icon"`, `tone="dark" | "light"`)
- **Clear Space & Usage:** Maintain padding equal to at least half the icon height around the mark. Do not distort, recolour outside brand tokens, or place low-contrast versions on busy photography without a deep ocean overlay.

## 3. Colour Palette (Ocean Environmental Design System)

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Deep Ocean | `--color-sidebar` | `#123B50` | Sidebar, headings, button hover |
| Ocean Teal | `--color-primary` | `#087E8B` | Primary CTA buttons, links & active nav |
| Aqua Blue | `--color-accent` | `#42B7C5` | Highlights, logo detail & accents |
| Mist | `--color-surface-elevated` | `#D9EEF0` | Selected rows, secondary buttons, dropdowns |
| Natural Sand | `--color-bg` | `#F4F1E8` | Main application background |
| White | `--color-surface` | `#FFFFFF` | Cards, panels, and data tables |
| Charcoal | `--color-text` | `#26343B` | Body text and labels |
| Border Grey | `--color-border` | `#DCE5E8` | Card outlines and table dividers |
| Warning Amber | `--color-warning` | `#B7791F` | Due-in-5-days reminders & part-paid bills |
| Error Red | `--color-danger` | `#C0392B` | Overdue bills & failed WhatsApp deliveries |

**No Green Rule:** The brand never uses green. Success states use Ocean Teal, highlights use Aqua Blue, and surfaces use Sand, Mist and White.

**Glow & Contrast Rule:** Use ocean-teal glow sparingly (only on the active sidebar item, primary CTA buttons, and keyboard focus rings). Never apply glow to every card or data row.

## 4. Typography
- **Interface & Headings:** **Inter** (`next/font/google`, `--font-inter`) — crisp, neutral, legible across dashboards, tables, and forms.
- **Financial & Numeric Data:** **JetBrains Mono** (`next/font/google`, `--font-jetbrains-mono`, `tabular-nums`) — reserved for currency totals, balances, invoice numbers, payment references, and WhatsApp numbers.

## 5. Photography Direction
- Authentic commercial photography of waste collection trucks, clean tree-lined urban boulevards, and sustainable municipal operations:
  - Hero banner: [`public/images/hero-collection-truck.jpg`](../public/images/hero-collection-truck.jpg)
  - Login visual panel: [`public/images/login-operations-scene.jpg`](../public/images/login-operations-scene.jpg)
- Always apply a deep ocean gradient scrim over photography behind text to guarantee WCAG-compliant contrast.

## 6. Live Preview
Inspect every token, logo variant, typography specimen, component state, and responsive layout live at **`/brand`** (`src/app/brand/page.tsx`).
