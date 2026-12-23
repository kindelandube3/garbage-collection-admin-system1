"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField } from "@/components/ui";

function PortalResetInner() {
  const sp = useSearchParams();
  const token = sp.get("token") || "";
  const [customerNumber, setCustomerNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setSuccess(null); setIsLoading(true);
    try {
      const res = await fetch("/api/portal/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerNumber, phone }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Request failed");
      setSuccess(data.message || "If the account exists, a reset request was recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally { setIsLoading(false); }
  }

  async function handleReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setIsLoading(true);
    try {
      const res = await fetch("/api/portal/auth/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, purpose: "password_reset" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Reset failed");
      setSuccess("Password updated. You can now sign in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally { setIsLoading(false); }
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
          <h1 className="mt-2 text-2xl font-bold tracking-tight">{token ? "Set a new password" : "Reset your password"}</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
            {token ? "Choose a new password for your account." : "Enter your customer number and registered phone number. If you have a reset link from your service provider, open it directly."}
          </p>
          {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
          {success && <div className="mt-4 rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: "var(--color-success-bg)", borderColor: "var(--color-success-border)", color: "var(--color-success-text)" }}>{success}</div>}

          {token ? (
            <form onSubmit={(e) => void handleReset(e)} className="mt-6 space-y-4">
              <FormField id="password" label="New password" required>
                <input id="password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <FormField id="confirm" label="Confirm password" required>
                <input id="confirm" type="password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <button type="submit" disabled={isLoading} className="eco-btn-primary w-full px-4 py-2.5 text-sm">{isLoading ? "Saving..." : "Update password"}</button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleRequest(e)} className="mt-6 space-y-4">
              <FormField id="customerNumber" label="Customer number" required>
                <input id="customerNumber" type="text" required value={customerNumber} onChange={(e) => setCustomerNumber(e.target.value)} placeholder="INVC-000001" className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <FormField id="phone" label="Registered phone number" required>
                <input id="phone" type="text" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+260..." className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <button type="submit" disabled={isLoading} className="eco-btn-primary w-full px-4 py-2.5 text-sm">{isLoading ? "Submitting..." : "Request password reset"}</button>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>For security, reset completion may require a reset link from your service provider.</p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}


export default function PortalResetPage() {
  return (
    <Suspense fallback={<div className='min-h-screen' style={{ backgroundColor: 'var(--color-bg)' }} />}>
      <PortalResetInner />
    </Suspense>
  );
}

