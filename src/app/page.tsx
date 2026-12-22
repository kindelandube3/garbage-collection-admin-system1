import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { STRINGS } from "@/lib/strings";
import { BRAND_CONFIG } from "@/lib/theme";

export default function HomePage() {
  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      {/* Commercial SaaS Top Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "rgba(255, 255, 255, 0.92)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="min-w-0 rounded-lg">
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="full" showTagline />
            </span>
            <span className="inline-flex sm:hidden">
              <BrandLogo variant="compact" />
            </span>
          </Link>

          <nav className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/portal"
              className="eco-btn-secondary whitespace-nowrap px-3.5 py-2 text-xs sm:text-sm"
            >
              {STRINGS.app.goToPortalButton}
            </Link>
            <Link
              href="/login"
              className="eco-btn-primary inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-2 text-xs sm:px-4 sm:text-sm"
            >
              <span>{STRINGS.app.goToLoginButton}</span>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-8 sm:px-6 sm:py-12">
        {/* Photographic Hero Section */}
        <section className="eco-card eco-on-dark eco-animate-enter relative overflow-hidden">
          <div className="relative min-h-[400px] p-6 sm:min-h-[450px] sm:p-12 lg:flex lg:items-center">
            <Image
              src={BRAND_CONFIG.assets.heroTruckPhoto}
              alt="invcflow waste collection truck operating in a clean city"
              fill
              priority
              sizes="(max-width: 1200px) 100vw, 1152px"
              className="object-cover object-right"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(95deg, rgba(18,59,80,0.97) 0%, rgba(8,126,139,0.86) 46%, rgba(18,59,80,0.38) 100%)",
              }}
            />

            <div className="relative z-10 max-w-xl space-y-5">
              <span
                className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--color-success-bg)",
                  color: "var(--color-success-text)",
                  borderColor: "var(--color-success-border)",
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--color-primary)" }}
                />
                {STRINGS.landing.heroEyebrow}
              </span>

              <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
                Smarter Waste Management.{" "}
                <span
                  className="font-editorial-italic"
                  style={{ color: "var(--color-primary-soft)" }}
                >
                  Cleaner Communities.
                </span>
              </h1>

              <p
                className="text-sm leading-relaxed sm:text-base"
                style={{ color: "var(--color-text-muted)" }}
              >
                {STRINGS.landing.heroDescription}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/login"
                  className="eco-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm"
                >
                  <span>{STRINGS.app.goToLoginButton}</span>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
                <Link
                  href="/portal"
                  className="eco-btn-secondary inline-flex items-center px-5 py-3 text-sm"
                >
                  {STRINGS.app.goToPortalButton}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Enterprise Capabilities */}
        <section className="eco-animate-enter-delay space-y-6">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {STRINGS.landing.pillarsTitle}
            </h2>
            <p
              className="mt-1.5 text-sm"
              style={{ color: "var(--color-text-muted)" }}
            >
              {STRINGS.landing.pillarsSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STRINGS.landing.pillars.map((pillar, index) => (
              <article
                key={pillar.title}
                className="eco-card eco-card-interactive p-5"
              >
                <span
                  className="font-mono-numeric inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--color-success-bg)",
                    color: "var(--color-primary-soft)",
                    borderColor: "var(--color-success-border)",
                  }}
                >
                  0{index + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold">{pillar.title}</h3>
                <p
                  className="mt-2 text-xs leading-relaxed sm:text-sm"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  {pillar.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer
        className="eco-sidebar border-t"
        style={{
          backgroundColor: "var(--color-sidebar)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6">
          <BrandLogo variant="compact" tone="light" />
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            {STRINGS.landing.footerNotice}
          </p>
        </div>
      </footer>
    </div>
  );
}
