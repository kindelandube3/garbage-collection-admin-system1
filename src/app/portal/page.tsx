"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField, StatCard, StatusBadge } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

interface PortalPayload {
  account: {
    fullName: string;
    whatsappNumber: string;
    address: string;
    areaName: string;
    collectionDay: string;
    isActive: boolean;
  };
  totals: {
    totalBilled: number;
    totalPaid: number;
    currentBalance: number;
  };
  recentBills: Array<{
    id: string;
    billing_month: string;
    amount_due: number;
    balance: number;
    due_date: string;
    status: string;
  }>;
}

export default function CustomerPortalPage() {
  const [phone, setPhone] = useState("");
  const [data, setData] = useState<PortalPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [submitType, setSubmitType] = useState<"request" | "complaint">("request");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsLoading(true);
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lookup", whatsappNumber: phone }),
      });
      const json = (await res.json()) as PortalPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || "Account lookup failed");
      setData(json);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCustomerSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data) return;
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: submitType,
          whatsappNumber: data.account.whatsappNumber,
          description,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Submission failed");
      setDescription("");
      setSuccess(
        submitType === "request"
          ? "Your extra pickup request has been submitted to KINVCFLOW Operations."
          : "Your service feedback has been logged with KINVCFLOW Support."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      <header className="eco-sidebar border-b" style={{ backgroundColor: "var(--color-sidebar)", borderColor: "var(--color-border)" }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/">
            <BrandLogo variant="compact" tone="light" />
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="eco-btn-secondary px-3.5 py-2 text-xs">
              Home
            </Link>
            <Link href="/login" className="eco-btn-primary px-3.5 py-2 text-xs">
              Staff Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <section className="eco-card p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>
            KINVCFLOW Resident & Business Self-Service
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Customer Service{" "}
            <span className="font-editorial-italic text-3xl sm:text-4xl" style={{ color: "var(--color-primary-soft)" }}>
              Portal
            </span>
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-text-muted)" }}>
            Check your weekly collection day, review your billing balance, or
            submit a pickup request or service complaint.
          </p>

          <form onSubmit={(e) => void handleLookup(e)} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter registered WhatsApp number (e.g. +15550100001)"
              className="eco-input font-mono-numeric flex-1 px-4 py-2.5 text-sm"
            />
            <button type="submit" disabled={isLoading} className="eco-btn-primary px-5 py-2.5 text-sm">
              {isLoading ? "Checking..." : "View My Account"}
            </button>
          </form>
        </section>

        {error && <ErrorBanner message={error} />}
        {success && (
          <div className="rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: "var(--color-success-bg)", borderColor: "var(--color-success-border)", color: "var(--color-success-text)" }}>
            {success}
          </div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                label="Collection Schedule"
                value={data.account.collectionDay || "Weekly"}
                badgeLabel={data.account.areaName}
                badgeTone="success"
              />
              <StatCard
                label="Total Paid"
                value={formatCurrency(data.totals.totalPaid)}
                badgeTone="info"
              />
              <StatCard
                label="Current Balance"
                value={formatCurrency(data.totals.currentBalance)}
                badgeLabel={data.totals.currentBalance === 0 ? "Up to date" : "Balance due"}
                badgeTone={data.totals.currentBalance === 0 ? "success" : "warning"}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="eco-card p-6">
                <h2 className="text-base font-bold">Recent Bills</h2>
                {data.recentBills.length === 0 ? (
                  <p className="mt-3 text-xs" style={{ color: "var(--color-text-muted)" }}>
                    No bills issued on this account yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y" style={{ borderColor: "var(--color-border)" }}>
                    {data.recentBills.map((b) => (
                      <li key={b.id} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <p className="font-mono-numeric font-semibold">{b.billing_month}</p>
                          <p style={{ color: "var(--color-text-muted)" }}>Due {b.due_date}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-numeric font-semibold">{formatCurrency(b.balance)}</span>
                          <StatusBadge label={b.status.replace("_", " ")} tone={b.status === "paid" ? "success" : "warning"} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="eco-card p-6">
                <h2 className="text-base font-bold">Submit Request or Feedback</h2>
                <form onSubmit={(e) => void handleCustomerSubmit(e)} className="mt-4 space-y-4">
                  <FormField id="p-type" label="Submission Type">
                    <select id="p-type" value={submitType} onChange={(e) => setSubmitType(e.target.value as "request" | "complaint")} className="eco-input w-full px-3 py-2 text-sm">
                      <option value="request">Request Extra Pickup</option>
                      <option value="complaint">Report Missed Pickup / Complaint</option>
                    </select>
                  </FormField>
                  <FormField id="p-desc" label="Details" required>
                    <textarea id="p-desc" rows={3} required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your pickup request or service issue..." className="eco-input w-full p-3 text-sm" />
                  </FormField>
                  <button type="submit" disabled={isSubmitting} className="eco-btn-primary px-4 py-2 text-xs">
                    {isSubmitting ? "Submitting..." : "Submit to KINVCFLOW"}
                  </button>
                </form>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
