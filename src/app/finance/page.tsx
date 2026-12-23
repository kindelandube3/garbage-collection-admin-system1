"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
import { PaymentSubmissionsPanel } from "@/components/admin/PaymentSubmissionsPanel";
import {
  DataTable,
  type DataTableColumn,
  ErrorBanner,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { formatCurrency } from "@/lib/format";

interface FinanceRow {
  id: string;
  customer_id: string;
  customer_name: string;
  area_name: string;
  billing_month: string;
  amount_due: number;
  amount_paid: number;
  balance: number;
  due_date: string;
  status: "unpaid" | "part_paid" | "paid";
  is_overdue: boolean;
}

interface FinanceSummary {
  billCount: number;
  paidCount: number;
  partPaidCount: number;
  unpaidCount: number;
  overdueCount: number;
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  totalOverdue: number;
  collectionRate: number;
}

interface AreaOption {
  id: string;
  name: string;
}

export default function FinancePage() {
  const [billingMonth, setBillingMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [areaId, setAreaId] = useState("all");
  const [status, setStatus] = useState("all");
  const [areas, setAreas] = useState<AreaOption[]>([]);

  const [rows, setRows] = useState<FinanceRow[]>([]);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        billingMonth: billingMonth || "all",
        areaId,
        status,
      });
      const [repRes, areasRes] = await Promise.all([
        fetch(`/api/finance/report?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/areas", { cache: "no-store" }),
      ]);
      const data = (await repRes.json()) as {
        items?: FinanceRow[];
        summary?: FinanceSummary;
        error?: string;
      };
      if (!repRes.ok) throw new Error(data.error || "Failed to load report");
      setRows(data.items || []);
      setSummary(data.summary || null);

      if (areasRes.ok) {
        const aData = (await areasRes.json()) as { areas?: AreaOption[] };
        setAreas(aData.areas || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report");
    } finally {
      setIsLoading(false);
    }
  }, [billingMonth, areaId, status]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const exportUrl = `/api/finance/export?${new URLSearchParams({
    billingMonth: billingMonth || "all",
    areaId,
    status,
  }).toString()}`;

  const columns: DataTableColumn<FinanceRow>[] = [
    {
      key: "customer",
      header: "Customer",
      render: (r) => (
        <Link
          href={`/customers/${r.customer_id}/statement`}
          className="eco-link-underline font-semibold"
        >
          {r.customer_name}
        </Link>
      ),
    },
    {
      key: "area",
      header: "Area",
      render: (r) => (
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {r.area_name}
        </span>
      ),
    },
    {
      key: "month",
      header: "Month",
      render: (r) => <span className="font-mono-numeric text-xs">{r.billing_month}</span>,
    },
    {
      key: "due",
      header: "Billed",
      align: "right",
      render: (r) => <span className="font-mono-numeric">{formatCurrency(r.amount_due)}</span>,
    },
    {
      key: "paid",
      header: "Collected",
      align: "right",
      render: (r) => <span className="font-mono-numeric">{formatCurrency(r.amount_paid)}</span>,
    },
    {
      key: "balance",
      header: "Outstanding",
      align: "right",
      render: (r) => (
        <span className="font-mono-numeric font-semibold">
          {formatCurrency(r.balance)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          label={
            r.is_overdue
              ? "Overdue"
              : r.status === "part_paid"
                ? "Part Paid"
                : r.status === "paid"
                  ? "Paid"
                  : "Unpaid"
          }
          tone={
            r.status === "paid"
              ? "success"
              : r.is_overdue
                ? "danger"
                : r.status === "part_paid"
                  ? "warning"
                  : "info"
          }
          withDot
        />
      ),
    },
  ];

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Finance & Billing"
          title="Finance &"
          titleAccent="Collections"
          description="Filter paid, unpaid, part-paid, and overdue accounts by area and month, and export CSV reports."
          actions={
            <>
              <Link href="/bills" className="eco-btn-secondary px-4 py-2 text-xs">
                Manage Bills
              </Link>
              <a
                href={exportUrl}
                className="eco-btn-primary inline-flex items-center px-4 py-2 text-xs"
              >
                Export CSV
              </a>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Billed"
            value={formatCurrency(summary?.totalBilled || 0)}
            badgeLabel={`${summary?.billCount || 0} bills`}
            badgeTone="info"
          />
          <StatCard
            label="Collected"
            value={formatCurrency(summary?.totalCollected || 0)}
            badgeLabel={`${summary?.collectionRate || 0}% rate`}
            badgeTone="success"
          />
          <StatCard
            label="Outstanding"
            value={formatCurrency(summary?.totalOutstanding || 0)}
            badgeLabel={`${(summary?.unpaidCount || 0) + (summary?.partPaidCount || 0)} open`}
            badgeTone="warning"
          />
          <StatCard
            label="Overdue"
            value={formatCurrency(summary?.totalOverdue || 0)}
            badgeLabel={`${summary?.overdueCount || 0} overdue`}
            badgeTone="danger"
          />
        </div>

        <section className="eco-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <input
            aria-label="Filter month"
            type="month"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            className="eco-input px-3 py-2 text-sm"
          />
          <select
            aria-label="Filter area"
            value={areaId}
            onChange={(e) => setAreaId(e.target.value)}
            className="eco-input px-3 py-2 text-sm"
          >
            <option value="all">All Areas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="eco-input px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="part_paid">Part Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="overdue">Overdue</option>
          </select>
        </section>

        {error && (
          <ErrorBanner message={error} onRetry={() => void loadReport()} />
        )}

        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          emptyTitle="No financial records for this filter"
          emptyDescription="Run monthly billing in Bills & Payments to populate financial reports."
        />

        <PaymentSubmissionsPanel />
      </main>
    </RoleNavBar>
  );
}
