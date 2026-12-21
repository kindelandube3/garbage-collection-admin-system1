"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { STRINGS } from "@/lib/strings";
import { BRAND_CONFIG } from "@/lib/theme";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage(STRINGS.auth.missingCredentials);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        setErrorMessage(payload.error || STRINGS.auth.invalidCredentials);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage(STRINGS.auth.serverError);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main
      className="grid min-h-screen grid-cols-1 lg:grid-cols-12"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      {/* Left Photographic Brand Panel */}
      <section className="eco-on-dark relative hidden overflow-hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Image
          src={BRAND_CONFIG.assets.loginScenePhoto}
          alt="Clean tree-lined urban boulevard supported by KINVCFLOW operations"
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(160deg, rgba(18,59,99,0.94) 0%, rgba(23,105,170,0.84) 55%, rgba(18,59,99,0.74) 100%)",
          }}
        />

        <div className="relative z-10">
          <Link href="/" className="inline-block rounded-lg">
            <BrandLogo variant="full" showTagline tone="light" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <span
            className="inline-flex rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: "var(--color-success-bg)",
              color: "var(--color-success-text)",
              borderColor: "var(--color-success-border)",
            }}
          >
            {STRINGS.auth.loginVisualBadge}
          </span>
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            {STRINGS.auth.loginVisualHeading}
          </h2>
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--color-text-muted)" }}
          >
            {STRINGS.auth.loginVisualBody}
          </p>
        </div>

        <p
          className="relative z-10 text-xs"
          style={{ color: "var(--color-text-muted)" }}
        >
          {STRINGS.landing.footerNotice}
        </p>
      </section>

      {/* Right Login Form Panel */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-6">
        <div className="eco-card eco-animate-enter w-full max-w-md p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between">
            <Link href="/" className="lg:hidden">
              <BrandLogo variant="compact" />
            </Link>
            <Link
              href="/"
              className="text-xs font-medium transition-colors hover:underline"
              style={{ color: "var(--color-text-muted)" }}
            >
              ← {STRINGS.auth.backToHome}
            </Link>
          </div>

          <h1 className="text-2xl font-bold tracking-tight">
            {STRINGS.auth.loginTitle}
          </h1>
          <p
            className="mt-1.5 text-sm"
            style={{ color: "var(--color-text-muted)" }}
          >
            {STRINGS.auth.loginSubtitle}
          </p>

          <form
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            className="mt-6 space-y-5"
          >
            <div>
              <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
                {STRINGS.auth.emailLabel}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={STRINGS.auth.emailPlaceholder}
                className="eco-input mt-2 w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
                {STRINGS.auth.passwordLabel}
              </label>
              <div className="relative mt-2">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={STRINGS.auth.passwordPlaceholder}
                  className="eco-input w-full py-2.5 pl-3.5 pr-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? STRINGS.auth.hidePasswordLabel
                      : STRINGS.auth.showPasswordLabel
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 transition-colors hover:bg-[var(--color-surface-elevated)]"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  {showPassword ? (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-5.94" strokeLinecap="round" />
                      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.49" strokeLinecap="round" />
                      <path d="M1 1l22 22" strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border p-3.5 text-xs font-medium sm:text-sm"
                style={{
                  backgroundColor: "var(--color-danger-bg)",
                  color: "var(--color-danger-text)",
                  borderColor: "var(--color-danger-border)",
                }}
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="eco-btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm"
            >
              {isSubmitting && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              )}
              <span>
                {isSubmitting
                  ? STRINGS.auth.submittingButton
                  : STRINGS.auth.submitButton}
              </span>
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
