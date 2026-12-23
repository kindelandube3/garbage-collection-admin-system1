"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField } from "@/components/ui";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. You can try again anytime.",
  google_not_configured:
    "Google sign-in is not yet configured on this server. Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in environment variables.",
  google_invalid_state:
    "Your Google sign-in session expired or was invalid. Please click Continue with Google again.",
  account_deactivated:
    "Your customer portal account is currently deactivated. Please contact your service provider.",
  google_auth_failed:
    "We could not complete Google sign-in. Please try again or sign in with your Customer ID.",
  google_start_failed:
    "Unable to start Google sign-in. Please verify your server configuration.",
};

function PortalLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthErrorCode = searchParams.get("error") || "";
  const initialError = oauthErrorCode ? OAUTH_ERROR_MESSAGES[oauthErrorCode] || OAUTH_ERROR_MESSAGES.google_auth_failed : null;

  const [customerNumber, setCustomerNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch("/api/portal/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerNumber, password }),
      });
      const data = (await res.json()) as { error?: string; mustChangePassword?: boolean };
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      router.push(data.mustChangePassword ? "/portal/change-password" : "/portal/account");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      <header className="eco-sidebar border-b" style={{ borderColor: "var(--glass-border-dark)" }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/">
            <BrandLogo variant="compact" tone="light" />
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="eco-btn-secondary px-3.5 py-2 text-xs">
              Home
            </Link>
            <Link href="/login" className="eco-btn-secondary px-3.5 py-2 text-xs">
              Staff Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-2">
        <section className="eco-card eco-animate-enter p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>
            invcflow Customer Portal
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Sign in to your{" "}
            <span className="font-editorial-italic text-3xl sm:text-4xl" style={{ color: "var(--color-primary-soft)" }}>
              account
            </span>
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
            Continue with your Google account to register or sign in instantly, or use your Customer ID (for example{" "}
            <span className="font-mono-numeric">INV-2026-0001</span>).
          </p>

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} />
            </div>
          )}

          {/* Official Google OAuth 2.0 CTA */}
          <div className="mt-6">
            <a
              href="/api/portal/auth/google"
              className="flex w-full items-center justify-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-semibold text-[#171D26] shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-[#8294A9] hover:shadow-md active:translate-y-0"
              style={{ borderColor: "var(--color-border)" }}
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.09A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.57.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.09Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.09c.94-2.84 3.59-4.95 6.71-4.95Z"
                />
              </svg>
              <span>Continue with Google</span>
            </a>
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1" style={{ backgroundColor: "var(--color-border)" }} />
            <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
              or sign in with Customer ID
            </span>
            <div className="h-px flex-1" style={{ backgroundColor: "var(--color-border)" }} />
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <FormField id="customerNumber" label="Customer ID" required>
              <input
                id="customerNumber"
                type="text"
                required
                value={customerNumber}
                onChange={(e) => setCustomerNumber(e.target.value)}
                placeholder="INV-2026-0001"
                className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm"
                autoComplete="username"
              />
            </FormField>
            <FormField id="password" label="Password" required>
              <div className="flex gap-2">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="eco-input w-full px-3.5 py-2.5 text-sm"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="eco-btn-secondary px-3 py-2 text-xs"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </FormField>
            <button type="submit" disabled={isLoading} className="eco-btn-primary w-full px-4 py-2.5 text-sm">
              {isLoading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap gap-4 text-xs">
            <Link href="/portal/activate" className="font-semibold hover:underline" style={{ color: "var(--color-primary-soft)" }}>
              Activate account
            </Link>
            <Link href="/portal/reset" className="font-semibold hover:underline" style={{ color: "var(--color-primary-soft)" }}>
              Forgot password?
            </Link>
          </div>
        </section>

        <section className="eco-card eco-animate-enter-delay p-6 sm:p-8">
          <h2 className="text-base font-bold">What you can do</h2>
          <ul className="mt-4 space-y-3 text-sm" style={{ color: "var(--color-text-muted)" }}>
            <li>• Register instantly with Google and receive your unique invcflow Customer ID.</li>
            <li>• View your invoices, current balance, and confirmed payment history.</li>
            <li>• Submit payments for verification and track approval status.</li>
            <li>• Check your collection schedule, operating area, and assigned team.</li>
            <li>• Submit service requests or complaints and receive notifications.</li>
          </ul>
          <div
            className="mt-6 rounded-xl border p-4 text-xs"
            style={{
              borderColor: "var(--color-border)",
              backgroundColor: "rgba(213, 225, 239, 0.35)",
              color: "var(--color-text-muted)",
            }}
          >
            <p className="font-semibold" style={{ color: "var(--color-text)" }}>
              New to invcflow?
            </p>
            <p className="mt-1">
              Click <strong>Continue with Google</strong> to create your portal account automatically. Your service provider will assign your waste collection plan and area to activate scheduled pickups.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function CustomerPortalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }} />}>
      <PortalLoginInner />
    </Suspense>
  );
}
