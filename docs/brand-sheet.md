# KINVCFLOW — One-Page Brand Sheet

## 1. Brand Identity
- **Product Name:** **KINVCFLOW** *(Admin System: KINVCFLOW Admin)*
- **Tagline:** *"Intelligent Services. Cleaner Communities."*
- **Positioning:** A confident, modern waste-collection operations and billing administration platform built for municipal and private collection teams.

## 2. Logo System
- **Symbol Concept:** An original geometric K monogram framed by a continuous circular flow orbit — communicating knowledge-driven service and uninterrupted collection cycles without relying on generic recycling or rubbish-bin imagery.
- **Asset Files:**
  - Full horizontal wordmark (light background): [`public/brand/logo.svg`](../public/brand/logo.svg)
  - Full horizontal wordmark (dark background): [`public/brand/logo-on-dark.svg`](../public/brand/logo-on-dark.svg)
  - Square app icon: [`public/brand/icon.svg`](../public/brand/icon.svg)
  - Square app icon (dark background): [`public/brand/icon-on-dark.svg`](../public/brand/icon-on-dark.svg)
  - Browser favicon: [`src/app/icon.svg`](../src/app/icon.svg)
  - Reusable React component: [`src/components/BrandLogo.tsx`](../src/components/BrandLogo.tsx) (`variant="full" | "compact" | "icon"`, `tone="dark" | "light"`)
- **Clear Space & Usage:** Maintain padding equal to at least half the icon height around the mark. Do not distort, recolour outside brand tokens, or place low-contrast versions on busy photography without a deep azure overlay.

## 3. Colour Palette (Modern Azure Design System)

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Deep Azure | `--color-sidebar` | `#123B63` | Sidebar, headings, button hover |
| Primary Blue | `--color-primary` | `#1769AA` | Primary CTA buttons, links & active nav |
| Sky Blue | `--color-accent` | `#55A9E8` | Highlights, logo detail & accents |
| Pale Azure | `--color-surface-elevated` | `#EAF4FC` | Selected rows, secondary buttons, dropdowns |
| Cloud Grey | `--color-bg` | `#F3F6F9` | Main application background |
| Pure White | `--color-surface` | `#FFFFFF` | Cards, panels, and data tables |
| Border Grey | `--color-border` | `#D7E0E8` | Card outlines and table dividers |
| Slate Text | `--color-text` | `#34495E` | Body text and labels |
| Warning Amber | `--color-warning` | `#B7791F` | Due-in-5-days reminders & part-paid bills |
| Error Red | `--color-danger` | `#C0392B` | Overdue bills & failed WhatsApp deliveries |
| Success Green | `--color-success` | `#1E8E5A` | Completed collections & paid statuses |

**Glow & Contrast Rule:** Use azure glow sparingly (only on the active sidebar item, primary CTA buttons, and keyboard focus rings). Never apply glow to every card or data row.

## 4. Typography
- **Interface & Headings:** **Inter** (`next/font/google`, `--font-inter`) — crisp, neutral, legible across dashboards, tables, and forms.
- **Financial & Numeric Data:** **JetBrains Mono** (`next/font/google`, `--font-jetbrains-mono`, `tabular-nums`) — reserved for currency totals, balances, invoice numbers, payment references, and WhatsApp numbers.

## 5. Photography Direction
- Authentic commercial photography of modern waste collection trucks, clean tree-lined urban boulevards, and sustainable municipal operations:
  - Hero banner: [`public/images/hero-collection-truck.jpg`](../public/images/hero-collection-truck.jpg)
  - Login visual panel: [`public/images/login-operations-scene.jpg`](../public/images/login-operations-scene.jpg)
- Always apply a deep azure gradient scrim over photography behind text to guarantee WCAG-compliant contrast.

## 6. Live Preview
Inspect every token, logo variant, typography specimen, component state, and responsive layout live at **`/brand`** (`src/app/brand/page.tsx`).
