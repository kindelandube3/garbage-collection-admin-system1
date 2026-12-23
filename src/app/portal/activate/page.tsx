"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField } from "@/components/ui";

function PortalActivateInner() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setIsLoading(true);
    try {
      const res = await fetch("/api/portal/auth/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, purpose: "activation" }),
      });
      const data = (await res.json()) as { error?: string; customerNumber?: string };
      if (!res.ok) throw new Error(data.error || "Activation failed");
      setSuccess(`Account activated for ${data.customerNumber || "your account"}. You can now sign in.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      <header className="eco-sidebar border-b" style={{ backgroundColor: "var(--color-sidebar)", borderColor: "var(--color-border)" }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/"><BrandLogo variant="compact" tone="light" /></Link>
          <Link href="/portal" className="eco-btn-secondary px-3.5 py-2 text-xs">Back to sign in</Link>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-10 sm:px-6">
        <section className="eco-card p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>Customer Portal</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Activate your account</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>Set a password to activate your invcflow customer portal account.</p>
          {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
          {success && <div className="mt-4 rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: "var(--color-success-bg)", borderColor: "var(--color-success-border)", color: "var(--color-success-text)" }}>{success}</div>}
          {!token && <div className="mt-4"><ErrorBanner message="Activation link is missing. Use the secure link provided by your service provider." /></div>}
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <FormField id="password" label="New password" required>
              <input id="password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" autoComplete="new-password" />
            </FormField>
            <FormField id="confirm" label="Confirm password" required>
              <input id="confirm" type="password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" autoComplete="new-password" />
            </FormField>
            <button type="submit" disabled={isLoading || !token} className="eco-btn-primary w-full px-4 py-2.5 text-sm">{isLoading ? "Activating..." : "Activate account"}</button>
          </form>
          {success && <div className="mt-4"><Link href="/portal" className="eco-btn-secondary inline-block px-4 py-2 text-xs">Go to sign in</Link></div>}
        </section>
      </main>
    </div>
  );
}


export default function PortalActivatePage() {
  return (
    <Suspense fallback={<div className='min-h-screen' style={{ backgroundColor: 'var(--color-bg)' }} />}>
      <PortalActivateInner />
    </Suspense>
  );
}

