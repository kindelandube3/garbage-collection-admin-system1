# KINVCFLOW Design System Specification (`DESIGN.md`)

**Brand:** KINVCFLOW — *Intelligent Services. Cleaner Communities.*

**Theme:** Modern Azure Enterprise SaaS
**Target Tools:** Next.js 15 + Tailwind CSS 4 + Google Stitch Design Collaboration

---

## 1. Brand & Semantic Colour Tokens (`src/app/globals.css`, `src/lib/theme.ts`)

| Token | Hex / Value | Role |
| --- | --- | --- |
| `--color-bg` | `#F3F6F9` | Primary application canvas (Cloud Grey) |
| `--color-sidebar` | `#123B63` | Vertical navigation rail (Deep Azure) |
| `--color-surface` | `#FFFFFF` | Cards, panels, modals, tables (Pure White) |
| `--color-surface-elevated` | `#EAF4FC` | Dropdowns, selected rows, secondary buttons (Pale Azure) |
| `--color-surface-hover` | `#DCEBF9` | Active hover surface |
| `--color-primary` | `#1769AA` | Primary CTA buttons, links, active indicators |
| `--color-primary-hover` | `#123B63` | Primary CTA hover (Deep Azure) |
| `--color-primary-deep` | `#123B63` | Subtle brand fills & photographic scrims |
| `--color-primary-soft` | `#1769AA` | Positive trends, mono identifiers, italic accents |
| `--color-accent` | `#55A9E8` | Highlights & logo detail (Sky Blue) |
| `--color-text` | `#34495E` | Primary body copy (Slate Text) |
| `--color-text-muted` | `#5A6F82` | Descriptions, metadata, table headers |
| `--color-text-subtle` | `#7A8FA3` | Section eyebrows & placeholders |
| `--color-heading` | `#123B63` | Headings (Deep Azure) |
| `--color-border` | `#D7E0E8` | Card outlines & table dividers (Border Grey) |
| `--color-border-strong` | `#B9C9D6` | Hover borders & elevated menus |
| `--color-warning` | `#B7791F` | Due-soon, part-paid, maintenance warnings |
| `--color-danger` | `#C0392B` | Overdue, missed, failed, licence expiry alerts |
| `--color-info` | `#1769AA` | Scheduled notices & informational badges |

**Glow Discipline:** Reserve azure glow (`--shadow-active-glow`) strictly for the active sidebar link, primary CTA buttons, and keyboard focus rings (`--shadow-focus-ring`).

---

## 2. Typography Hierarchy (`src/app/layout.tsx`)

- **Interface & Headings:** `Inter` (`--font-inter`)
  - Page Title (H1): `24px–30px` (`text-2xl sm:text-3xl`), `font-bold`, `tracking-tight`
  - Section Title (H2): `16px–20px` (`text-base` to `text-xl`), `font-bold`
  - Body Copy: `14px` (`text-sm`), `leading-relaxed`
  - Labels & Table Headers: `11px–12px`, `font-semibold`, `uppercase`, `tracking-wider`
- **Financial & Technical Data:** `JetBrains Mono` (`--font-jetbrains-mono`, `.font-mono-numeric`, `tabular-nums`) — used for ZMW currency figures, invoice/assignment/ticket references, dates, weights (`kg`), and phone numbers.
- **Editorial Emphasis (Sparing):** `Instrument Serif` italic (`--font-editorial`, `.font-editorial-italic`) — used on a single accent word in hero/workspace titles only.

---

## 3. Layout, Spacing & Sidebar Dimensions

- **Desktop Content Container:** `max-w-7xl` (`1280px`), horizontal padding `px-4 sm:px-6 lg:px-8`, vertical rhythm `space-y-6 py-8`.
- **Vertical Sidebar (`RoleNavBar`):** `264px` expanded (`w-[264px]`), `80px` collapsed (`w-20`), sticky full-height on `lg+`, slide-over `288px` drawer (`w-72 max-w-[85vw]`) on `< lg`.
- **Top Bar:** Sticky `backdrop-blur-md`, global customer search input, notifications link, and role-aware staff account dropdown.
- **Responsive Breakpoints:** Desktop `1440×900`, Laptop `1280×800`, Tablet `768×1024`, Mobile `390×844` (zero horizontal page overflow; tables scroll inside `.overflow-x-auto` card wrappers).

---

## 4. Core Component Styles (`src/components/ui/`)

- **Cards (`.eco-card`):** `#FFFFFF` background, `1px solid #D7E0E8`, `16px` radius (`rounded-2xl` / `--radius-lg`), subtle elevation shadow, optional `-2px` hover lift (`.eco-card-interactive`).
- **Buttons:** Primary (`.eco-btn-primary`: `#1769AA` fill, white text, `font-semibold`, subtle azure glow, hover `#123B63`) and Secondary (`.eco-btn-secondary`: `#EAF4FC` fill, `#D7E0E8` border, `#34495E` text).
- **Form Controls (`.eco-input`):** `#FFFFFF` fill, `1px solid #D7E0E8`, `#1769AA` focus border + `3px` azure focus ring.
- **Tables (`DataTable`):** `#FFFFFF` sticky header row, `11px` uppercase muted headers, `1px` row dividers, `#EAF4FC` row hover, skeleton pulse loading state, `EmptyState` fallback.
- **Status Badges (`StatusBadge`):** Pill radius, `14%` tinted background, `35%` semantic border, optional `6px` status dot (`success`, `warning`, `danger`, `info`, `neutral`).

---

## 5. Motion & Accessibility Standards

- **Motion:** Restrained `150ms–360ms` cubic-bezier transitions (`ecoFadeUp` entrance, `.eco-link-underline` hover reveal). Full `@media (prefers-reduced-motion: reduce)` override disables all animations/transitions.
- **Accessibility:** WCAG AA contrast on azure surfaces, semantic `<button>` / `<nav>` / `role="dialog"` / `role="alert"` landmarks, `Escape`-key dismissal on modals and dropdowns, explicit `aria-label` on icon-only controls, and verified **100/100 Lighthouse Accessibility**.
