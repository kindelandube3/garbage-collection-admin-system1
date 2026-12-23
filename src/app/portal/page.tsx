"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField } from "@/components/ui";

export default function CustomerPortalLoginPage() {
  const router = useRouter();
  const [customerNumber, setCustomerNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      router.push("/portal/account");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      <header className="eco-sidebar border-b" style={{ backgroundColor: "var(--color-sidebar)", borderColor: "var(--color-border)" }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/"><BrandLogo variant="compact" tone="light" /></Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="eco-btn-secondary px-3.5 py-2 text-xs">Home</Link>
            <Link href="/login" className="eco-btn-secondary px-3.5 py-2 text-xs">Staff Sign In</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-2">
        <section className="eco-card p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>
            invcflow Customer Portal
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Sign in to your{" "}
            <span className="font-editorial-italic text-3xl sm:text-4xl" style={{ color: "var(--color-primary-soft)" }}>account</span>
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
            Use the customer number provided by your service provider (for example <span className="font-mono-numeric">INVC-000001</span>).
          </p>

          {error && <div className="mt-4"><ErrorBanner message={error} /></div>}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <FormField id="customerNumber" label="Customer number" required>
              <input id="customerNumber" type="text" required value={customerNumber} onChange={(e) => setCustomerNumber(e.target.value)} placeholder="INVC-000001" className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm" autoComplete="username" />
            </FormField>
            <FormField id="password" label="Password" required>
              <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="eco-input w-full px-3.5 py-2.5 text-sm" autoComplete="current-password" />
            </FormField>
            <button type="submit" disabled={isLoading} className="eco-btn-primary w-full px-4 py-2.5 text-sm">
              {isLoading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap gap-4 text-xs">
            <Link href="/portal/activate" className="font-semibold hover:underline" style={{ color: "var(--color-primary-soft)" }}>Activate account</Link>
            <Link href="/portal/reset" className="font-semibold hover:underline" style={{ color: "var(--color-primary-soft)" }}>Forgot password?</Link>
          </div>
        </section>

        <section className="eco-card p-6 sm:p-8">
          <h2 className="text-base font-bold">What you can do</h2>
          <ul className="mt-4 space-y-3 text-sm" style={{ color: "var(--color-text-muted)" }}>
            <li> View your bills, balance, and payment history.</li>
            <li> Submit a payment for verification.</li>
            <li> See your collection day, area, and assigned collection team.</li>
            <li> Submit service requests or complaints and track their status.</li>
            <li> Receive important service notifications.</li>
          </ul>
          <div className="mt-6 rounded-xl border p-4 text-xs" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface-elevated)", color: "var(--color-text-muted)" }}>
            <p className="font-semibold" style={{ color: "var(--color-text)" }}>Need an account?</p>
            <p className="mt-1">Your service provider creates your portal account and gives you a customer number and secure activation link.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
