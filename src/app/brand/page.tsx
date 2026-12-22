import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import {
  DataTable,
  type DataTableColumn,
  EmptyState,
  ErrorBanner,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { formatCurrency } from "@/lib/format";
import { STRINGS } from "@/lib/strings";
import { BRAND_CONFIG, BRAND_SWATCHES } from "@/lib/theme";

const SYNTHETIC_KPI_CARDS = [
  {
    label: "Active Accounts (Example)",
    value: "1,240",
    delta: "+4.8% vs last month",
    tone: "success" as const,
  },
  {
    label: "Collected This Month (Example)",
    value: formatCurrency(28450),
    delta: "81.4% collection rate",
    tone: "success" as const,
  },
  {
    label: "Due in 5 Days (Example)",
    value: formatCurrency(4120),
    delta: "62 unpaid bills",
    tone: "warning" as const,
  },
  {
    label: "Overdue Balance (Example)",
    value: formatCurrency(2380),
    delta: "19 overdue accounts",
    tone: "danger" as const,
  },
] as const;

const SYNTHETIC_TABLE_ROWS = [
  {
    id: "INV-2026-0142",
    customer: "Riverside Homes (Synthetic)",
    whatsapp: "+15550100012",
    area: "Riverside Heights",
    plan: "Household",
    amount: "ZMW 150.00",
    status: "Paid",
    tone: "success" as const,
  },
  {
    id: "INV-2026-0143",
    customer: "Central Mart Trading (Synthetic)",
    whatsapp: "+15550100024",
    area: "Central Market",
    plan: "Business",
    amount: "ZMW 450.00",
    status: "Part Paid",
    tone: "warning" as const,
  },
  {
    id: "INV-2026-0144",
    customer: "Acacia Apartments (Synthetic)",
    whatsapp: "+15550100031",
    area: "Northside Estates",
    plan: "Business",
    amount: "ZMW 450.00",
    status: "Overdue",
    tone: "danger" as const,
  },
  {
    id: "INV-2026-0145",
    customer: "Khumalo Residence (Synthetic)",
    whatsapp: "+15550100044",
    area: "Northside Estates",
    plan: "Household",
    amount: "ZMW 150.00",
    status: "Scheduled",
    tone: "info" as const,
  },
] as const;

function badgeStyles(tone: "success" | "warning" | "danger" | "info") {
  switch (tone) {
    case "success":
      return {
        backgroundColor: "var(--color-success-bg)",
        color: "var(--color-success-text)",
        borderColor: "var(--color-success-border)",
      };
    case "warning":
      return {
        backgroundColor: "var(--color-warning-bg)",
        color: "var(--color-warning-text)",
        borderColor: "var(--color-warning-border)",
      };
    case "danger":
      return {
        backgroundColor: "var(--color-danger-bg)",
        color: "var(--color-danger-text)",
        borderColor: "var(--color-danger-border)",
      };
    case "info":
      return {
        backgroundColor: "var(--color-info-bg)",
        color: "var(--color-info-text)",
        borderColor: "var(--color-info-border)",
      };
  }
}

export default function BrandPreviewPage() {
  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.92)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="rounded-lg">
            <BrandLogo variant="full" showTagline />
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/" className="eco-btn-secondary px-3.5 py-2 text-xs">
              Home
            </Link>
            <Link href="/login" className="eco-btn-primary px-4 py-2 text-xs">
              {STRINGS.app.goToLoginButton}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        <section className="eco-animate-enter space-y-3">
          <span
            className="inline-flex rounded-full border px-3.5 py-1 text-xs font-semibold"
            style={badgeStyles("info")}
          >
            {STRINGS.brandPreview.syntheticBadge}
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {STRINGS.brandPreview.title}
          </h1>
          <p
            className="max-w-3xl text-sm leading-relaxed sm:text-base"
            style={{ color: "var(--color-text-muted)" }}
          >
            {STRINGS.brandPreview.subtitle}
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">
            1. Logo System (Full, Compact, Square Icon & Light/Dark)
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="eco-card flex flex-col justify-between gap-6 p-6">
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--color-text-muted)" }}
              >
                Full Wordmark · Light Surface
              </p>
              <BrandLogo variant="full" showTagline />
            </div>

            <div className="eco-card flex flex-col justify-between gap-6 p-6">
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--color-text-muted)" }}
              >
                Compact & Square Icon · Sidebar
              </p>
              <div className="flex flex-wrap items-center gap-6">
                <BrandLogo variant="compact" />
                <BrandLogo variant="icon" />
              </div>
            </div>

            <div
              className="flex flex-col justify-between gap-6 rounded-2xl border p-6"
              style={{ backgroundColor: "#123B50", borderColor: "#087E8B" }}
            >
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "#D9EEF0" }}
              >
                Full Wordmark · Dark Surface
              </p>
              <BrandLogo variant="full" tone="light" showTagline />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">
            2. Ocean Environmental Colour Palette
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {BRAND_SWATCHES.map((swatch) => (
              <div key={swatch.token} className="eco-card overflow-hidden">
                <div
                  className="h-16 w-full border-b"
                  style={{
                    backgroundColor: swatch.hex,
                    borderColor: "var(--color-border)",
                  }}
                />
                <div className="p-3.5">
                  <p className="text-sm font-semibold">{swatch.name}</p>
                  <p
                    className="font-mono-numeric mt-0.5 text-xs"
                    style={{ color: "var(--color-primary-soft)" }}
                  >
                    {swatch.hex}
                  </p>
                  <p
                    className="mt-1 text-[11px]"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    {swatch.usage}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">
            3. Typography System (Inter + JetBrains Mono)
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="eco-card space-y-4 p-6">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--color-primary-soft)" }}
              >
                Inter · Interface & Headings
              </span>
              <p className="text-3xl font-bold tracking-tight">
                Heading 1 · Operations{" "}
                <span
                  className="font-editorial-italic text-4xl"
                  style={{ color: "var(--color-primary-soft)" }}
                >
                  Overview
                </span>
              </p>
              <p className="text-xl font-semibold tracking-tight">
                Heading 2 · Monthly Collection Summary
              </p>
              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--color-text-muted)" }}
              >
                Body Copy · Track active households and commercial routes,
                reconcile staff-recorded payments, and schedule approved
                WhatsApp collection notices with clear status visibility.{" "}
                <Link
                  href="/login"
                  className="eco-link-underline font-medium"
                  style={{ color: "var(--color-primary-soft)" }}
                >
                  Animated underline link →
                </Link>
              </p>
              <p
                className="text-xs font-semibold uppercase tracking-[0.12em]"
                style={{ color: "var(--color-text-subtle)" }}
              >
                LABEL · AREA COLLECTION SCHEDULE
              </p>
            </div>

            <div className="eco-card space-y-4 p-6">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--color-primary-soft)" }}
              >
                JetBrains Mono · Financial & Reference Figures (ZMW)
              </span>
              <div className="space-y-3">
                <div
                  className="flex items-baseline justify-between border-b pb-2"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Monthly Billed Total (Example)
                  </span>
                  <span className="font-mono-numeric text-2xl font-bold">
                    ZMW 34,950.00
                  </span>
                </div>
                <div
                  className="flex items-baseline justify-between border-b pb-2"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Invoice Reference
                  </span>
                  <span
                    className="font-mono-numeric text-sm font-medium"
                    style={{ color: "var(--color-primary-soft)" }}
                  >
                    INV-2026-0142
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Synthetic WhatsApp Number
                  </span>
                  <span className="font-mono-numeric text-sm">+15550100012</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">
            4. Interactive Controls, Form Inputs & Status Badges
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="eco-card space-y-5 p-6">
              <h3 className="text-sm font-semibold">
                Buttons (Hover & Keyboard Focus States)
              </h3>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="eco-btn-primary px-4 py-2.5 text-sm"
                >
                  Primary Action
                </button>
                <button
                  type="button"
                  className="eco-btn-secondary px-4 py-2.5 text-sm"
                >
                  Secondary Action
                </button>
                <button
                  type="button"
                  disabled
                  className="eco-btn-primary px-4 py-2.5 text-sm"
                >
                  Disabled Primary
                </button>
              </div>

              <div
                className="border-t pt-4"
                style={{ borderColor: "var(--color-border)" }}
              >
                <h3 className="mb-3 text-sm font-semibold">Status Badges</h3>
                <div className="flex flex-wrap gap-2">
                  <span
                    className="rounded-full border px-3 py-1 text-xs font-semibold"
                    style={badgeStyles("success")}
                  >
                    Paid · Active · Delivered
                  </span>
                  <span
                    className="rounded-full border px-3 py-1 text-xs font-semibold"
                    style={badgeStyles("warning")}
                  >
                    Part Paid · Due in 5 Days
                  </span>
                  <span
                    className="rounded-full border px-3 py-1 text-xs font-semibold"
                    style={badgeStyles("danger")}
                  >
                    Overdue · Failed
                  </span>
                  <span
                    className="rounded-full border px-3 py-1 text-xs font-semibold"
                    style={badgeStyles("info")}
                  >
                    Scheduled · Queued
                  </span>
                </div>
              </div>
            </div>

            <div className="eco-card space-y-4 p-6">
              <h3 className="text-sm font-semibold">Inputs & Search Field</h3>
              <div>
                <label
                  htmlFor="preview-search"
                  className="block text-xs font-medium"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  Search Field Specimen
                </label>
                <div className="relative mt-1.5">
                  <svg
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--color-text-subtle)" }}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                  </svg>
                  <input
                    id="preview-search"
                    name="previewSearch"
                    type="search"
                    readOnly
                    defaultValue=""
                    placeholder="Search customers, areas, or invoice IDs..."
                    className="eco-input w-full py-2.5 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="preview-input"
                    className="block text-xs font-medium"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Standard Input
                  </label>
                  <input
                    id="preview-input"
                    name="previewArea"
                    type="text"
                    readOnly
                    defaultValue="Northside Estates"
                    className="eco-input mt-1.5 w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="preview-error"
                    className="block text-xs font-medium"
                    style={{ color: "var(--color-danger-text)" }}
                  >
                    Validation Error State
                  </label>
                  <input
                    id="preview-error"
                    name="previewError"
                    type="text"
                    readOnly
                    defaultValue="invalid-number"
                    className="eco-input mt-1.5 w-full px-3 py-2 text-sm"
                    style={{ borderColor: "var(--color-danger)" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight">
              5. Reusable StatCard Primitives (Synthetic ZMW Example)
            </h2>
            <span
              className="text-xs"
              style={{ color: "var(--color-text-muted)" }}
            >
              Illustrative data only — live billing metrics connect in Phase 1
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SYNTHETIC_KPI_CARDS.map((card) => (
              <StatCard
                key={card.label}
                label={card.label}
                value={card.value}
                badgeLabel={card.delta}
                badgeTone={card.tone}
              />
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">
            6. Reusable DataTable, Empty & Error States (S7 Primitives)
          </h2>
          <DataTable
            rows={SYNTHETIC_TABLE_ROWS}
            rowKey={(row) => row.id}
            columns={
              [
                {
                  key: "id",
                  header: "Invoice",
                  render: (row) => (
                    <span
                      className="font-mono-numeric text-xs"
                      style={{ color: "var(--color-primary-soft)" }}
                    >
                      {row.id}
                    </span>
                  ),
                },
                {
                  key: "customer",
                  header: "Customer",
                  render: (row) => <span className="font-medium">{row.customer}</span>,
                },
                {
                  key: "whatsapp",
                  header: "WhatsApp",
                  render: (row) => (
                    <span
                      className="font-mono-numeric text-xs"
                      style={{ color: "var(--color-text-muted)" }}
                    >
                      {row.whatsapp}
                    </span>
                  ),
                },
                {
                  key: "area",
                  header: "Area",
                  render: (row) => (
                    <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                      {row.area}
                    </span>
                  ),
                },
                {
                  key: "amount",
                  header: "Amount",
                  align: "right",
                  render: (row) => (
                    <span className="font-mono-numeric font-semibold">{row.amount}</span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => (
                    <StatusBadge label={row.status} tone={row.tone} withDot />
                  ),
                },
              ] satisfies DataTableColumn<(typeof SYNTHETIC_TABLE_ROWS)[number]>[]
            }
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <EmptyState
              title="Empty State Specimen"
              description="Shown across Areas, Customers, Bills, and Message logs when a filter matches zero records."
            />
            <div className="flex flex-col justify-center">
              <ErrorBanner
                title="API Error Banner Specimen"
                message="Example server error banner used across forms and data views when an API request fails."
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">
            7. Application Shell & Hero Banner Composition
          </h2>
          <div className="eco-card overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div
                className="eco-sidebar border-b p-4 md:col-span-3 md:border-b-0 md:border-r"
                style={{
                  backgroundColor: "var(--color-sidebar)",
                  borderColor: "var(--color-border)",
                }}
              >
                <BrandLogo variant="compact" tone="light" />
                <ul className="mt-5 space-y-1.5 text-xs font-medium">
                  <li className="eco-nav-active rounded-lg px-3 py-2">
                    Dashboard
                  </li>
                  <li
                    className="rounded-lg px-3 py-2"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Finance & Billing
                  </li>
                  <li
                    className="rounded-lg px-3 py-2"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Operations & Areas
                  </li>
                  <li
                    className="rounded-lg px-3 py-2"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Admin & Staff
                  </li>
                </ul>
              </div>

              <div className="md:col-span-9">
                <div
                  className="flex items-center justify-between border-b px-4 py-3"
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.9)",
                    borderColor: "var(--color-border)",
                  }}
                >
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-text-muted)" }}
                  >
                    Top Navigation Bar · Search · Notifications · Staff Account
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={badgeStyles("success")}
                  >
                    Admin
                  </span>
                </div>

                <div className="p-4 sm:p-6">
                  <div
                    className="eco-on-dark relative min-h-[200px] overflow-hidden rounded-xl border p-6"
                    style={{ borderColor: "var(--color-border)" }}
                  >
                    <Image
                      src={BRAND_CONFIG.assets.heroTruckPhoto}
                      alt="invcflow hero banner specimen with waste collection truck"
                      fill
                      sizes="(max-width: 1024px) 100vw, 760px"
                      className="object-cover object-right"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(95deg, rgba(18,59,80,0.96) 0%, rgba(8,126,139,0.84) 50%, rgba(18,59,80,0.32) 100%)",
                      }}
                    />
                    <div className="relative z-10 max-w-md space-y-2.5">
                      <span
                        className="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        style={badgeStyles("success")}
                      >
                        Hero Banner Composition
                      </span>
                      <h3 className="text-xl font-bold tracking-tight sm:text-2xl">
                        {BRAND_CONFIG.tagline}
                      </h3>
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: "var(--color-text-muted)" }}
                      >
                        Cinematic commercial truck photography paired with a
                        deep azure overlay for crisp left-aligned legibility.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
