"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
import { WhatsappTestingPanel } from "@/components/admin/WhatsappTestingPanel";
import {
  DataTable,
  type DataTableColumn,
  ErrorBanner,
  FormField,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui";

interface MessageRow {
  id: string;
  customer_name: string;
  recipient_number: string;
  template_name: string;
  status: "queued" | "sent" | "delivered" | "read" | "failed";
  retry_count: number;
  scheduled_for: string | null;
  error_message: string | null;
  created_at: string;
}

interface AreaOption {
  id: string;
  name: string;
}

interface CustomerOption {
  id: string;
  full_name: string;
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [providerMode, setProviderMode] = useState<"mock" | "meta">("mock");
  const [statusFilter, setStatusFilter] = useState("all");
  const [templateFilter, setTemplateFilter] = useState("all");

  const [areas, setAreas] = useState<AreaOption[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);

  const [templateName, setTemplateName] = useState("collection_coming");
  const [audience, setAudience] = useState<
    "customer" | "area" | "unpaid" | "all"
  >("area");
  const [selectedAreaId, setSelectedAreaId] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [newCollectionDate, setNewCollectionDate] = useState("");

  const [preview, setPreview] = useState<{
    eligibleCount: number;
    skippedOptOut: number;
    sampleNames: string[];
  } | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        templateName: templateFilter,
      });
      const [msgRes, areaRes, custRes] = await Promise.all([
        fetch(`/api/messages?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/areas", { cache: "no-store" }),
        fetch("/api/customers?page=1&pageSize=100&status=active", {
          cache: "no-store",
        }),
      ]);
      const mData = (await msgRes.json()) as {
        messages?: MessageRow[];
        providerMode?: "mock" | "meta";
        error?: string;
      };
      if (!msgRes.ok) throw new Error(mData.error || "Failed to load messages");
      setMessages(mData.messages || []);
      setProviderMode(mData.providerMode || "mock");

      if (areaRes.ok) {
        const aData = (await areaRes.json()) as { areas?: AreaOption[] };
        const list = aData.areas || [];
        setAreas(list);
        if (!selectedAreaId && list[0]) setSelectedAreaId(list[0].id);
      }
      if (custRes.ok) {
        const cData = (await custRes.json()) as { items?: CustomerOption[] };
        const list = cData.items || [];
        setCustomers(list);
        if (!selectedCustomerId && list[0]) setSelectedCustomerId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load messages");
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, templateFilter, selectedAreaId, selectedCustomerId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const refreshPreview = useCallback(async () => {
    try {
      const res = await fetch("/api/messages/preview-recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          areaId: audience === "area" ? selectedAreaId : undefined,
          customerId: audience === "customer" ? selectedCustomerId : undefined,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          eligibleCount: number;
          skippedOptOut: number;
          sampleNames: string[];
        };
        setPreview(data);
      }
    } catch {
      // Ignore transient preview errors
    }
  }, [audience, selectedAreaId, selectedCustomerId]);

  useEffect(() => {
    void refreshPreview();
  }, [refreshPreview]);

  async function handleSendNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBanner(null);
    setIsSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateName,
          audience,
          areaId: audience === "area" ? selectedAreaId : undefined,
          customerId: audience === "customer" ? selectedCustomerId : undefined,
          scheduledFor: scheduledFor || null,
          newCollectionDate:
            templateName === "missed_pickup" ? newCollectionDate : undefined,
          processImmediately: !scheduledFor,
        }),
      });
      const data = (await res.json()) as {
        queuedCount?: number;
        deliveredCount?: number;
        failedCount?: number;
        skippedOptOut?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to send notices");
      setBanner(
        `Queued ${data.queuedCount || 0} message(s), delivered ${data.deliveredCount || 0}, failed ${data.failedCount || 0}, skipped ${data.skippedOptOut || 0} opted-out.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send notices");
    } finally {
      setIsSending(false);
    }
  }

  async function handleProcessQueue() {
    setIsSending(true);
    setError(null);
    try {
      const res = await fetch("/api/messages/process-queue", {
        method: "POST",
      });
      const data = (await res.json()) as {
        processedCount?: number;
        deliveredCount?: number;
        failedCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to process queue");
      setBanner(
        `Queue run: processed ${data.processedCount || 0}, delivered ${data.deliveredCount || 0}, failed ${data.failedCount || 0}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process queue");
    } finally {
      setIsSending(false);
    }
  }

  const deliveredCount = messages.filter(
    (m) => m.status === "delivered" || m.status === "sent" || m.status === "read"
  ).length;
  const queuedCount = messages.filter((m) => m.status === "queued").length;
  const failedCount = messages.filter((m) => m.status === "failed").length;

  const columns: DataTableColumn<MessageRow>[] = [
    {
      key: "customer",
      header: "Recipient",
      render: (m) => (
        <div>
          <p className="font-semibold">{m.customer_name || "Customer"}</p>
          <p
            className="font-mono-numeric text-xs"
            style={{ color: "var(--color-text-muted)" }}
          >
            {m.recipient_number}
          </p>
        </div>
      ),
    },
    {
      key: "template",
      header: "Template",
      render: (m) => (
        <span className="font-mono-numeric text-xs">{m.template_name}</span>
      ),
    },
    {
      key: "status",
      header: "Delivery Status",
      render: (m) => (
        <StatusBadge
          label={m.status}
          tone={
            m.status === "delivered" || m.status === "sent" || m.status === "read"
              ? "success"
              : m.status === "failed"
                ? "danger"
                : "info"
          }
          withDot
        />
      ),
    },
    {
      key: "retries",
      header: "Attempts",
      align: "right",
      render: (m) => <span className="font-mono-numeric">{m.retry_count}</span>,
    },
    {
      key: "time",
      header: "Created / Scheduled",
      render: (m) => (
        <span
          className="font-mono-numeric text-xs"
          style={{ color: "var(--color-text-muted)" }}
        >
          {m.scheduled_for ? `Sched: ${m.scheduled_for.slice(0, 16)}` : m.created_at.slice(0, 16).replace("T", " ")}
        </span>
      ),
    },
  ];

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Communication"
          title="WhatsApp"
          titleAccent="Notifications"
          description="Send approved templates to one customer, an area, unpaid accounts, or everyone while automatically enforcing STOP opt-outs."
          actions={
            <button
              type="button"
              disabled={isSending}
              onClick={() => void handleProcessQueue()}
              className="eco-btn-secondary px-4 py-2 text-xs"
            >
              Process Queue / Retry Failed
            </button>
          }
        />

        {/* Meta Cloud API Five-Recipient Testing Mode */}
        <WhatsappTestingPanel />

        {/* Safety Mode Indicator */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: "var(--color-info-bg)",
            borderColor: "var(--color-info-border)",
            color: "var(--color-info-text)",
          }}
        >
          <span>
            Active provider mode:{" "}
            <strong className="uppercase">{providerMode}</strong> —{" "}
            {providerMode === "mock"
              ? "Safe Mock Sender active (logs deliveries in Supabase; zero real customer messages sent)."
              : "Meta Sandbox Mode (restricted to WHATSAPP_TEST_RECIPIENT_NUMBER only)."}
          </span>
          <StatusBadge label="STOP Opt-Out Enforced" tone="success" withDot />
        </div>

        {banner && (
          <div
            className="rounded-xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: "var(--color-success-bg)",
              borderColor: "var(--color-success-border)",
              color: "var(--color-success-text)",
            }}
          >
            {banner}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <StatCard label="Total Logged" value={String(messages.length)} badgeTone="neutral" />
          <StatCard label="Delivered / Sent" value={String(deliveredCount)} badgeTone="success" />
          <StatCard label="Queued / Scheduled" value={String(queuedCount)} badgeTone="info" />
          <StatCard label="Failed (Retryable)" value={String(failedCount)} badgeTone="danger" />
        </div>

        {/* Compose & Recipient Picker (W4, W7, W8) */}
        <section className="eco-card p-6">
          <h2 className="text-base font-bold">
            Send or Schedule Notice (Recipient Picker)
          </h2>
          <form
            onSubmit={(e) => void handleSendNotice(e)}
            className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <FormField id="msg-template" label="Approved Template" required>
              <select
                id="msg-template"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                className="eco-input w-full px-3 py-2.5 text-sm"
              >
                <option value="collection_coming">
                  Collection Coming to Your Area
                </option>
                <option value="missed_pickup">
                  Missed or Delayed Collection
                </option>
                <option value="bills_ready">Bills Are Ready</option>
                <option value="bill_due_5_days">
                  Bill Due in 5 Days
                </option>
                <option value="hello_world">WhatsApp Connectivity Test</option>
              </select>
            </FormField>

            <FormField id="msg-audience" label="Recipients" required>
              <select
                id="msg-audience"
                value={audience}
                onChange={(e) =>
                  setAudience(
                    e.target.value as "customer" | "area" | "unpaid" | "all"
                  )
                }
                className="eco-input w-full px-3 py-2.5 text-sm"
              >
                <option value="area">Specific Area</option>
                <option value="unpaid">Unpaid Customers</option>
                <option value="customer">One Customer</option>
                <option value="all">All Active Customers</option>
              </select>
            </FormField>

            {audience === "area" && (
              <FormField id="msg-area" label="Target Area" required>
                <select
                  id="msg-area"
                  value={selectedAreaId}
                  onChange={(e) => setSelectedAreaId(e.target.value)}
                  className="eco-input w-full px-3 py-2.5 text-sm"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            {audience === "customer" && (
              <FormField id="msg-customer" label="Target Customer" required>
                <select
                  id="msg-customer"
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="eco-input w-full px-3 py-2.5 text-sm"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            {templateName === "missed_pickup" && (
              <FormField id="msg-new-date" label="New Collection Date">
                <input
                  id="msg-new-date"
                  type="date"
                  value={newCollectionDate}
                  onChange={(e) => setNewCollectionDate(e.target.value)}
                  className="eco-input font-mono-numeric w-full px-3 py-2.5 text-sm"
                />
              </FormField>
            )}

            <FormField
              id="msg-schedule"
              label="Schedule (Optional)"
              helperText="Leave blank to send immediately"
            >
              <input
                id="msg-schedule"
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="eco-input font-mono-numeric w-full px-3 py-2.5 text-sm"
              />
            </FormField>

            <div className="flex flex-col justify-end md:col-span-3">
              <div
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg)",
                  borderColor: "var(--color-border)",
                }}
              >
                <div className="text-xs">
                  <p className="font-semibold">
                    Recipient Preview:{" "}
                    <span
                      className="font-mono-numeric"
                      style={{ color: "var(--color-primary-soft)" }}
                    >
                      {preview?.eligibleCount ?? 0} eligible customer(s)
                    </span>
                  </p>
                  <p style={{ color: "var(--color-text-muted)" }}>
                    Skipped due to STOP opt-out: {preview?.skippedOptOut ?? 0}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isSending || (preview?.eligibleCount ?? 0) === 0}
                  className="eco-btn-primary px-5 py-2.5 text-sm"
                >
                  {isSending
                    ? "Sending..."
                    : scheduledFor
                      ? "Schedule Notice"
                      : `Send to ${preview?.eligibleCount ?? 0} Customer(s)`}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Message Log Filters (W9) */}
        <section className="eco-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          <select
            aria-label="Filter log by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="eco-input px-3 py-2 text-sm"
          >
            <option value="all">All Delivery Statuses</option>
            <option value="delivered">Delivered</option>
            <option value="sent">Sent</option>
            <option value="queued">Queued / Scheduled</option>
            <option value="failed">Failed</option>
          </select>

          <select
            aria-label="Filter log by template"
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value)}
            className="eco-input px-3 py-2 text-sm"
          >
            <option value="all">All Templates</option>
            <option value="bills_ready">bills_ready</option>
            <option value="bill_due_5_days">bill_due_5_days</option>
            <option value="collection_coming">collection_coming</option>
            <option value="missed_pickup">missed_pickup</option>
            <option value="hello_world">hello_world</option>
          </select>
        </section>

        {error && <ErrorBanner message={error} onRetry={() => void loadData()} />}

        <DataTable
          columns={columns}
          rows={messages}
          rowKey={(m) => m.id}
          isLoading={isLoading}
          emptyTitle="No WhatsApp messages logged yet"
          emptyDescription="Use the Recipient Picker above to send or schedule your first notice in safe mock mode."
        />
      </main>
    </RoleNavBar>
  );
}
