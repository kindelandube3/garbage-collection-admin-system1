"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
import { ErrorBanner, StatCard, StatusBadge } from "@/components/ui";
import { formatCurrency } from "@/lib/format";
import { BRAND_CONFIG } from "@/lib/theme";

interface DashboardData {
  company: { name: string; currency: string };
  billingMonth: string;
  kpis: {
    activeCustomers: number;
    inactiveCustomers: number;
    totalCustomers: number;
    amountBilledThisMonth: number;
    amountCollectedThisMonth: number;
    amountOutstandingThisMonth: number;
    collectionRate: number;
    overdueBillsCount: number;
    messagesDelivered: number;
    messagesFailed: number;
    messagesTotal: number;
  };
  areas: Array<{
    id: string;
    name: string;
    collectionDay: string;
    customerCount: number;
  }>;
  monthlyTrend: Array<{
    month: string;
    billed: number;
    collected: number;
  }>;
  recentPayments: Array<{
    id: string;
    customer_name: string;
    amount: number;
    method: string;
    paid_at: string;
  }>;
  recentMessages: Array<{
    id: string;
    customer_name: string;
    template_name: string;
    status: string;
    created_at: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard/summary", { cache: "no-store" });
      const json = (await res.json()) as DashboardData & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const maxTrendValue = Math.max(
    1,
    ...(data?.monthlyTrend.map((m) => Math.max(m.billed, m.collected)) || [1])
  );
  const totalAreaCustomers = Math.max(
    1,
    data?.areas.reduce((sum, a) => sum + a.customerCount, 0) || 1
  );

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Cinematic Operations Hero Banner */}
        <section className="eco-card eco-on-dark eco-animate-enter relative overflow-hidden">
          <div className="relative min-h-[200px] p-6 sm:p-8">
            <Image
              src={BRAND_CONFIG.assets.heroTruckPhoto}
              alt="KINVCFLOW waste collection truck"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover object-right opacity-55"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(95deg, rgba(18,59,99,0.97) 0%, rgba(23,105,170,0.86) 52%, rgba(18,59,99,0.4) 100%)",
              }}
            />
            <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <StatusBadge
                  label={`${data?.company.name || "KINVCFLOW"} · ${data?.billingMonth || "Current Month"}`}
                  tone="success"
                  withDot
                />
                <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                  Operations{" "}
                  <span
                    className="font-editorial-italic text-3xl sm:text-4xl"
                    style={{ color: "var(--color-primary-soft)" }}
                  >
                    Command Center
                  </span>
                </h1>
                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  Live customers, monthly billing totals, collections, route
                  schedules, and WhatsApp delivery performance directly from
                  Supabase.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/customers"
                  className="eco-btn-secondary px-3.5 py-2 text-xs"
                >
                  Customers
                </Link>
                <Link
                  href="/bills"
                  className="eco-btn-primary px-4 py-2 text-xs"
                >
                  Bills & Payments
                </Link>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <ErrorBanner message={error} onRetry={() => void loadDashboard()} />
        )}

        {/* 4 Live KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Active Customers"
            value={isLoading ? "—" : String(data?.kpis.activeCustomers ?? 0)}
            badgeLabel={`${data?.kpis.inactiveCustomers ?? 0} inactive`}
            badgeTone="info"
          />
          <StatCard
            label="Billed This Month"
            value={
              isLoading
                ? "—"
                : formatCurrency(data?.kpis.amountBilledThisMonth ?? 0)
            }
            badgeLabel={data?.billingMonth || "Month"}
            badgeTone="neutral"
          />
          <StatCard
            label="Collected This Month"
            value={
              isLoading
                ? "—"
                : formatCurrency(data?.kpis.amountCollectedThisMonth ?? 0)
            }
            badgeLabel={`${data?.kpis.collectionRate ?? 0}% collected`}
            badgeTone="success"
          />
          <StatCard
            label="Outstanding This Month"
            value={
              isLoading
                ? "—"
                : formatCurrency(data?.kpis.amountOutstandingThisMonth ?? 0)
            }
            badgeLabel={`${data?.kpis.overdueBillsCount ?? 0} overdue`}
            badgeTone={
              (data?.kpis.amountOutstandingThisMonth ?? 0) > 0
                ? "warning"
                : "success"
            }
          />
        </section>

        {/* Billing Trend Chart + Area Breakdown */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="eco-card p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">
                  Monthly Billing vs. Collections
                </h2>
                <p
                  className="text-xs"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  Derived from live bills in Supabase
                </p>
              </div>
              <Link
                href="/finance"
                className="eco-link-underline text-xs font-medium"
                style={{ color: "var(--color-primary-soft)" }}
              >
                Finance report →
              </Link>
            </div>

            {data && data.monthlyTrend.length > 0 ? (
              <div className="mt-6 space-y-4">
                {data.monthlyTrend.map((point) => {
                  const billedPct = Math.round(
                    (point.billed / maxTrendValue) * 100
                  );
                  const collectedPct = Math.round(
                    (point.collected / maxTrendValue) * 100
                  );
                  return (
                    <div key={point.month} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-numeric font-semibold">
                          {point.month}
                        </span>
                        <span
                          className="font-mono-numeric"
                          style={{ color: "var(--color-text-muted)" }}
                        >
                          {formatCurrency(point.collected)} /{" "}
                          {formatCurrency(point.billed)}
                        </span>
                      </div>
                      <div
                        className="h-3 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: "var(--color-bg)" }}
                      >
                        <div
                          className="relative h-full rounded-full"
                          style={{
                            width: `${billedPct}%`,
                            backgroundColor: "var(--color-surface-elevated)",
                          }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width:
                                billedPct > 0
                                  ? `${Math.min(100, Math.round((collectedPct / billedPct) * 100))}%`
                                  : "0%",
                              backgroundColor: "var(--color-primary)",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p
                className="mt-8 text-sm"
                style={{ color: "var(--color-text-muted)" }}
              >
                No monthly bills generated yet. Run your first monthly bill run
                in Bills & Payments to populate this chart.
              </p>
            )}
          </div>

          <div className="eco-card p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Customers & Schedule by Area</h2>
              <Link
                href="/areas"
                className="eco-link-underline text-xs font-medium"
                style={{ color: "var(--color-primary-soft)" }}
              >
                Manage areas →
              </Link>
            </div>

            <ul className="mt-5 space-y-4">
              {(data?.areas || []).map((area) => {
                const share = Math.round(
                  (area.customerCount / totalAreaCustomers) * 100
                );
                return (
                  <li key={area.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{area.name}</span>
                      <span
                        className="font-mono-numeric"
                        style={{ color: "var(--color-text-muted)" }}
                      >
                        {area.collectionDay} · {area.customerCount} ({share}%)
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--color-bg)" }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${share}%`,
                          backgroundColor: "var(--color-primary)",
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Recent Payments & WhatsApp Activity */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="eco-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Recent Recorded Payments</h2>
              <Link
                href="/bills"
                className="eco-link-underline text-xs font-medium"
                style={{ color: "var(--color-primary-soft)" }}
              >
                Record payment →
              </Link>
            </div>

            {data && data.recentPayments.length > 0 ? (
              <ul className="mt-4 divide-y" style={{ borderColor: "var(--color-border)" }}>
                {data.recentPayments.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold">{p.customer_name}</p>
                      <p style={{ color: "var(--color-text-muted)" }}>
                        {p.method.replace("_", " ")} · {p.paid_at.slice(0, 10)}
                      </p>
                    </div>
                    <span
                      className="font-mono-numeric font-semibold"
                      style={{ color: "var(--color-primary-soft)" }}
                    >
                      {formatCurrency(p.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p
                className="mt-4 text-xs"
                style={{ color: "var(--color-text-muted)" }}
              >
                No payments recorded yet.
              </p>
            )}
          </div>

          <div className="eco-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Recent WhatsApp Notices</h2>
              <Link
                href="/messages"
                className="eco-link-underline text-xs font-medium"
                style={{ color: "var(--color-primary-soft)" }}
              >
                Open WhatsApp →
              </Link>
            </div>

            {data && data.recentMessages.length > 0 ? (
              <ul className="mt-4 divide-y" style={{ borderColor: "var(--color-border)" }}>
                {data.recentMessages.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold">{m.customer_name}</p>
                      <p
                        className="font-mono-numeric"
                        style={{ color: "var(--color-text-muted)" }}
                      >
                        {m.template_name} · {m.created_at.slice(0, 10)}
                      </p>
                    </div>
                    <StatusBadge
                      label={m.status}
                      tone={
                        m.status === "delivered" || m.status === "sent"
                          ? "success"
                          : m.status === "failed"
                            ? "danger"
                            : "info"
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p
                className="mt-4 text-xs"
                style={{ color: "var(--color-text-muted)" }}
              >
                No WhatsApp notices sent yet. Visit WhatsApp to send safe mock
                or test-number notices.
              </p>
            )}
          </div>
        </section>
      </main>
    </RoleNavBar>
  );
}
