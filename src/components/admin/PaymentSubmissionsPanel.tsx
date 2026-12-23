"use client";

import { useCallback, useEffect, useState } from "react";
import { DataTable, type DataTableColumn, ErrorBanner, StatusBadge } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

interface SubmissionRow {
  id: string;
  bill_id: string;
  amount: number;
  method: string;
  reference: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  verified_at: string | null;
  customers: { full_name?: string; customer_number?: string | null; whatsapp_number?: string } | null;
  bills: { billing_month?: string; amount_due?: number; amount_paid?: number; status?: string } | null;
}

const VERIFY_METHODS = ["cash", "mobile_money", "bank"] as const;
type VerifyMethod = (typeof VERIFY_METHODS)[number];

function defaultVerifyMethod(method: string): VerifyMethod {
  return (VERIFY_METHODS as readonly string[]).includes(method) ? (method as VerifyMethod) : "cash";
}

export function PaymentSubmissionsPanel() {
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [methodChoice, setMethodChoice] = useState<Record<string, VerifyMethod>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/payment-submissions", { cache: "no-store" });
      const json = (await res.json()) as { submissions?: SubmissionRow[]; error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load payment submissions");
      setSubmissions(json.submissions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load payment submissions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function verify(row: SubmissionRow) {
    setBusyId(row.id);
    setError(null);
    setMessage(null);
    try {
      const method = methodChoice[row.id] || defaultVerifyMethod(row.method);
      const res = await fetch("/api/admin/payment-submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, action: "verify", method }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to verify payment");
      setMessage(`Payment of ${formatCurrency(row.amount)} verified and applied to the customer's bill.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify payment");
    } finally {
      setBusyId(null);
    }
  }

  async function reject(row: SubmissionRow) {
    const note = window.prompt("Reason for rejecting this payment submission (optional):", "");
    if (note === null) return;
    setBusyId(row.id);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/payment-submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, action: "reject", note }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to reject payment");
      setMessage("Payment submission rejected and the customer was notified.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject payment");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = submissions.filter((s) => s.status === "pending" || s.status === "submitted").length;

  const columns: DataTableColumn<SubmissionRow>[] = [
    {
      key: "customer",
      header: "Customer",
      render: (s) => (
        <div>
          <p className="font-semibold">{s.customers?.full_name || "Customer"}</p>
          <p className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>
            {s.customers?.customer_number || "—"} {s.customers?.whatsapp_number ? `• ${s.customers.whatsapp_number}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "bill",
      header: "Bill",
      render: (s) => (
        <div>
          <p className="font-mono-numeric text-xs font-semibold">{s.bills?.billing_month || "—"}</p>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            Balance {formatCurrency(Math.max(0, Number(s.bills?.amount_due || 0) - Number(s.bills?.amount_paid || 0)))}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (s) => <span className="font-mono-numeric font-semibold">{formatCurrency(Number(s.amount))}</span>,
    },
    {
      key: "method",
      header: "Method / Reference",
      render: (s) => (
        <div>
          <p className="text-xs capitalize">{s.method.replace("_", " ")}</p>
          <p className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>{s.reference || "No reference"}</p>
          {s.notes && <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>{s.notes}</p>}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (s) => (
        <StatusBadge
          label={s.status}
          tone={s.status === "verified" ? "success" : s.status === "rejected" ? "danger" : "warning"}
        />
      ),
    },
    {
      key: "date",
      header: "Submitted",
      render: (s) => (
        <span className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>
          {s.created_at.slice(0, 16).replace("T", " ")}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (s) => {
        if (s.status !== "pending" && s.status !== "submitted") {
          return <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>Processed</span>;
        }
        return (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <select
              aria-label="Record payment as"
              value={methodChoice[s.id] || defaultVerifyMethod(s.method)}
              onChange={(e) => setMethodChoice((prev) => ({ ...prev, [s.id]: e.target.value as VerifyMethod }))}
              className="eco-input px-2 py-1 text-xs"
              disabled={busyId === s.id}
            >
              <option value="mobile_money">Mobile money</option>
              <option value="bank">Bank</option>
              <option value="cash">Cash</option>
            </select>
            <button
              type="button"
              disabled={busyId === s.id}
              onClick={() => void verify(s)}
              className="eco-btn-primary px-3 py-1 text-xs"
            >
              {busyId === s.id ? "..." : "Verify"}
            </button>
            <button
              type="button"
              disabled={busyId === s.id}
              onClick={() => void reject(s)}
              className="eco-btn-secondary px-3 py-1 text-xs"
            >
              Reject
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Portal Payment Submissions</h2>
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
          Payments submitted by customers through the portal. Verify against your received funds before applying them to a bill; verifying records a real payment and updates the bill. Customers cannot mark bills paid themselves.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {message && (
        <div
          className="rounded-xl border px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--color-success-bg)",
            borderColor: "var(--color-success-border)",
            color: "var(--color-success-text)",
          }}
        >
          {message}
        </div>
      )}

      <DataTable
        columns={columns}
        rows={submissions}
        rowKey={(s) => s.id}
        isLoading={loading}
        emptyTitle="No payment submissions yet"
        emptyDescription="Payments submitted by customers in the portal will appear here for verification."
      />
      {!loading && submissions.length > 0 && (
        <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {pendingCount} submission{pendingCount === 1 ? "" : "s"} awaiting verification.
        </p>
      )}
    </section>
  );
}
