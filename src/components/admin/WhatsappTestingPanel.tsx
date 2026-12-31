"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  DataTable,
  type DataTableColumn,
  ErrorBanner,
  FormField,
  StatCard,
  StatusBadge,
} from "@/components/ui";

interface TestRecipient {
  id: string;
  recipient_name: string;
  phone_number: string;
  customer_id: string | null;
  customer_number?: string | null;
  meta_authorized: boolean;
  verification_status: "pending" | "verified" | "unauthorized";
  notes: string | null;
  created_at: string;
}

interface TestMessage {
  id: string;
  recipient_name: string;
  recipient_phone: string;
  customer_number: string | null;
  notification_type: string;
  template_name: string;
  message_body: string | null;
  delivery_status: "submitted" | "sent" | "delivered" | "read" | "failed";
  whatsapp_message_id: string | null;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
}

interface NotificationSpec {
  key: string;
  label: string;
  defaultTemplate: string;
  defaultSampleMessage: string;
}

interface TestingDashboardData {
  mode: "testing";
  maxRecipients: number;
  config: {
    apiVersion: string;
    phoneNumberId: string;
    businessAccountId: string;
    testPhoneNumber: string;
    hasAccessToken: boolean;
    hasVerifyToken: boolean;
  };
  connection: {
    connected: boolean;
    displayPhoneNumber: string | null;
    verifiedName: string | null;
    errorCode?: string;
    errorMessage?: string;
    tokenExpired?: boolean;
  };
  stats: {
    registeredRecipients: number;
    verifiedRecipients: number;
    remainingSlots: number;
    totalMessagesSent: number;
  };
  lastMessage: TestMessage | null;
  recipients: TestRecipient[];
  messages: TestMessage[];
  notificationTypes: NotificationSpec[];
}

export function WhatsappTestingPanel() {
  const [data, setData] = useState<TestingDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add / edit recipient form
  const [recipientName, setRecipientName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [metaAuthorized, setMetaAuthorized] = useState(true);
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  // Send test message form
  const [selectedRecipientId, setSelectedRecipientId] = useState("");
  const [notificationType, setNotificationType] = useState("hello_world");
  const [sendMode, setSendMode] = useState<"template" | "text">("template");
  const [templateName, setTemplateName] = useState("hello_world");
  const [customMessage, setCustomMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/whatsapp/testing", { cache: "no-store" });
      const json = (await res.json()) as TestingDashboardData & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load WhatsApp testing dashboard");
      setData(json);
      if (!selectedRecipientId && json.recipients.length > 0) {
        setSelectedRecipientId(json.recipients[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load WhatsApp testing dashboard");
    } finally {
      setLoading(false);
    }
  }, [selectedRecipientId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSaveRecipient(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const url = editingId
        ? `/api/admin/whatsapp/testing/recipients/${editingId}`
        : "/api/admin/whatsapp/testing/recipients";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientName,
          phoneNumber,
          metaAuthorized,
          notes,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to save test recipient");

      setNotice(editingId ? "Test recipient updated." : "Authorized test recipient added.");
      setRecipientName("");
      setPhoneNumber("");
      setNotes("");
      setMetaAuthorized(true);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save test recipient");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(r: TestRecipient) {
    setEditingId(r.id);
    setRecipientName(r.recipient_name);
    setPhoneNumber(r.phone_number);
    setMetaAuthorized(r.meta_authorized);
    setNotes(r.notes || "");
    setError(null);
    setNotice(null);
  }

  async function removeRecipient(r: TestRecipient) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/whatsapp/testing/recipients/${r.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to remove recipient");
      if (selectedRecipientId === r.id) setSelectedRecipientId("");
      setNotice(`Removed ${r.recipient_name} (${r.phone_number}) from test recipients.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove recipient");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendTest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedRecipientId) {
      setError("Select one of your registered test recipients first.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/whatsapp/testing/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selectedRecipientId,
          notificationType,
          sendMode,
          templateName,
          customMessage,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        errorMessage?: string;
        message?: TestMessage;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.errorMessage || json.error || "WhatsApp Cloud API rejected the request.");
      }
      setNotice(
        `Submitted to Meta Cloud API (Status: submitted${json.message?.whatsapp_message_id ? ` • ID: ${json.message.whatsapp_message_id}` : ""}). Real delivery statuses (sent / delivered / read) update via Meta webhooks.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send WhatsApp test message");
      await load();
    } finally {
      setBusy(false);
    }
  }

  function handleNotificationTypeChange(nextKey: string) {
    setNotificationType(nextKey);
    const spec = data?.notificationTypes.find((n) => n.key === nextKey);
    if (spec) {
      setTemplateName(spec.defaultTemplate);
      setCustomMessage(spec.defaultSampleMessage);
    }
  }

  const recipientCols: DataTableColumn<TestRecipient>[] = [
    {
      key: "name",
      header: "Recipient",
      render: (r) => (
        <div>
          <p className="font-semibold">{r.recipient_name}</p>
          {r.notes && (
            <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
              {r.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone (E.164)",
      render: (r) => <span className="font-mono-numeric text-xs font-semibold">{r.phone_number}</span>,
    },
    {
      key: "meta",
      header: "Meta Allowlist",
      render: (r) => (
        <StatusBadge
          label={r.meta_authorized ? "Authorized in Meta" : "Not confirmed"}
          tone={r.meta_authorized ? "success" : "warning"}
        />
      ),
    },
    {
      key: "status",
      header: "Verification",
      render: (r) => (
        <StatusBadge
          label={r.verification_status}
          tone={
            r.verification_status === "verified"
              ? "success"
              : r.verification_status === "unauthorized"
                ? "danger"
                : "warning"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => startEdit(r)}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            Edit
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void removeRecipient(r)}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            Remove
          </button>
        </div>
      ),
    },
  ];

  const messageCols: DataTableColumn<TestMessage>[] = [
    {
      key: "recipient",
      header: "Recipient",
      render: (m) => (
        <div>
          <p className="font-semibold">{m.recipient_name}</p>
          <p className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>
            {m.recipient_phone}
            {m.customer_number ? ` • ${m.customer_number}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Notification / Template",
      render: (m) => (
        <div>
          <p className="text-xs font-semibold">{m.notification_type.replace(/_/g, " ")}</p>
          <p className="font-mono-numeric text-[11px]" style={{ color: "var(--color-text-muted)" }}>
            {m.template_name}
          </p>
        </div>
      ),
    },
    {
      key: "time",
      header: "Date & Time",
      render: (m) => (
        <span className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>
          {m.created_at.slice(0, 19).replace("T", " ")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Delivery Status",
      render: (m) => (
        <StatusBadge
          label={m.delivery_status}
          tone={
            m.delivery_status === "delivered" || m.delivery_status === "read"
              ? "success"
              : m.delivery_status === "failed"
                ? "danger"
                : m.delivery_status === "sent"
                  ? "info"
                  : "warning"
          }
        />
      ),
    },
    {
      key: "wamid",
      header: "WhatsApp Message ID / Error",
      render: (m) => (
        <div className="max-w-xs">
          {m.whatsapp_message_id && (
            <p className="truncate font-mono-numeric text-[11px]" title={m.whatsapp_message_id}>
              {m.whatsapp_message_id}
            </p>
          )}
          {m.error_message && (
            <p className="text-xs" style={{ color: "var(--color-danger-text)" }}>
              {m.error_code ? `[${m.error_code}] ` : ""}
              {m.error_message}
            </p>
          )}
        </div>
      ),
    },
  ];

  const atLimit = (data?.stats.registeredRecipients || 0) >= (data?.maxRecipients || 5) && !editingId;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold">WhatsApp Cloud API Integration</h2>
            <StatusBadge label="TESTING MODE (Max 5 Recipients)" tone="warning" />
          </div>
          <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
            Send real WhatsApp Cloud API messages to up to 5 Meta-authorized test recipients.
            Automatic notifications remain disabled until explicitly enabled for production.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="eco-btn-secondary px-3.5 py-2 text-xs"
        >
          {loading ? "Refreshing..." : "Refresh Status"}
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {data?.connection && !data.connection.connected && data.connection.errorMessage && (
        <div
          className="rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: "var(--color-warning-bg)",
            borderColor: "var(--color-warning-border)",
            color: "var(--color-warning-text)",
          }}
        >
          <strong>Meta Cloud API Connection Notice:</strong> {data.connection.errorMessage}
        </div>
      )}
      {notice && (
        <div
          className="rounded-xl border px-4 py-3 text-sm"
          style={{
            backgroundColor: "var(--color-success-bg)",
            borderColor: "var(--color-success-border)",
            color: "var(--color-success-text)",
          }}
        >
          {notice}
        </div>
      )}

      {/* Status KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Connection Status"
          value={data?.connection.connected ? "Connected" : "Disconnected"}
          badgeLabel={data?.config.apiVersion || "v21.0"}
          badgeTone={data?.connection.connected ? "success" : "danger"}
          helper={data?.config.phoneNumberId ? `ID: ${data.config.phoneNumberId}` : "No Phone Number ID"}
        />
        <StatCard
          label="Meta Test Number"
          value={data?.config.testPhoneNumber || "Not set"}
          badgeLabel="Testing Mode"
          badgeTone="warning"
          helper={data?.connection.verifiedName || "Official Meta test line"}
        />
        <StatCard
          label="Test Recipients"
          value={`${data?.stats.registeredRecipients ?? 0} / ${data?.maxRecipients ?? 5}`}
          badgeLabel={`${data?.stats.verifiedRecipients ?? 0} verified`}
          badgeTone={(data?.stats.verifiedRecipients ?? 0) > 0 ? "success" : "warning"}
          helper={`${data?.stats.remainingSlots ?? 5} slots remaining`}
        />
        <StatCard
          label="Last Message Status"
          value={data?.lastMessage ? data.lastMessage.delivery_status : "None yet"}
          badgeLabel={data?.lastMessage ? data.lastMessage.recipient_phone : "No sends"}
          badgeTone={
            data?.lastMessage?.delivery_status === "delivered" ||
            data?.lastMessage?.delivery_status === "read"
              ? "success"
              : data?.lastMessage?.delivery_status === "failed"
                ? "danger"
                : "info"
          }
          helper={data?.lastMessage ? data.lastMessage.created_at.slice(0, 16).replace("T", " ") : ""}
        />
      </div>

      {/* Two-column workspace: Manage 5 Recipients + Send Test Message */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Add / Edit Test Recipient */}
        <form onSubmit={(e) => void handleSaveRecipient(e)} className="eco-card space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">
              {editingId ? "Edit Test Recipient" : "Register Test Recipient (Max 5)"}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setRecipientName("");
                  setPhoneNumber("");
                  setNotes("");
                }}
                className="eco-btn-secondary px-2.5 py-1 text-xs"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <FormField id="wa-rec-name" label="Recipient Name" required>
            <input
              id="wa-rec-name"
              type="text"
              required
              disabled={atLimit}
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Supervisor 1 / Demo Tester"
              className="eco-input w-full px-3.5 py-2.5 text-sm"
            />
          </FormField>

          <FormField id="wa-rec-phone" label="Phone Number (International E.164, e.g. +260971234567)" required>
            <input
              id="wa-rec-phone"
              type="tel"
              required
              disabled={atLimit}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+260971234567"
              className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm"
            />
          </FormField>

          <FormField id="wa-rec-notes" label="Role / Notes (optional)">
            <input
              id="wa-rec-notes"
              type="text"
              disabled={atLimit}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Verified in Meta WhatsApp API Setup"
              className="eco-input w-full px-3.5 py-2.5 text-sm"
            />
          </FormField>

          <label className="flex items-center gap-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
            <input
              type="checkbox"
              disabled={atLimit}
              checked={metaAuthorized}
              onChange={(e) => setMetaAuthorized(e.target.checked)}
              className="h-4 w-4 accent-[#171D26]"
            />
            I have added and verified this phone number in Meta Developer Console&apos;s 5-recipient allowlist
          </label>

          {atLimit && (
            <p className="text-xs font-medium" style={{ color: "var(--color-warning-text)" }}>
              Maximum of 5 test recipients reached in Testing Mode. Remove a recipient to add a new one.
            </p>
          )}

          <button
            type="submit"
            disabled={busy || atLimit}
            className="eco-btn-primary w-full px-4 py-2.5 text-xs"
          >
            {busy ? "Saving..." : editingId ? "Update Recipient" : "Add Authorized Test Recipient"}
          </button>
        </form>

        {/* Right: Send Test WhatsApp Message */}
        <form onSubmit={(e) => void handleSendTest(e)} className="eco-card space-y-4 p-5">
          <h3 className="text-sm font-bold">Send Test WhatsApp Message</h3>

          <FormField id="wa-send-rec" label="Authorized Test Recipient" required>
            <select
              id="wa-send-rec"
              required
              value={selectedRecipientId}
              onChange={(e) => setSelectedRecipientId(e.target.value)}
              className="eco-input w-full px-3.5 py-2.5 text-sm"
            >
              <option value="">Select recipient...</option>
              {(data?.recipients || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.recipient_name} ({r.phone_number})
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="wa-send-type" label="Notification Type">
              <select
                id="wa-send-type"
                value={notificationType}
                onChange={(e) => handleNotificationTypeChange(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              >
                {(data?.notificationTypes || []).map((n) => (
                  <option key={n.key} value={n.key}>
                    {n.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="wa-send-mode" label="Delivery Format">
              <select
                id="wa-send-mode"
                value={sendMode}
                onChange={(e) => setSendMode(e.target.value as "template" | "text")}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              >
                <option value="template">Approved Meta Template (recommended)</option>
                <option value="text">Session Text (within 24h reply window)</option>
              </select>
            </FormField>
          </div>

          {sendMode === "template" ? (
            <FormField id="wa-tpl-name" label="Meta Template Name">
              <input
                id="wa-tpl-name"
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="hello_world"
                className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
          ) : (
            <FormField id="wa-text-body" label="Test Message Text (requires active 24h user window)">
              <textarea
                id="wa-text-body"
                rows={3}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="eco-input w-full p-3 text-sm"
              />
            </FormField>
          )}

          <button
            type="submit"
            disabled={busy || !selectedRecipientId}
            className="eco-btn-primary w-full px-4 py-2.5 text-xs"
          >
            {busy ? "Sending via Meta Cloud API..." : "Send Test WhatsApp Message"}
          </button>
        </form>
      </div>

      {/* Registered Test Recipients Table */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold">Registered Test Recipients (Max 5)</h3>
        <DataTable
          columns={recipientCols}
          rows={data?.recipients || []}
          rowKey={(r) => r.id}
          isLoading={loading}
          emptyTitle="No test recipients registered yet"
          emptyDescription="Add up to 5 Meta-authorized phone numbers above (including +260 Zambian numbers)."
        />
      </div>

      {/* Real Message History Table */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold">WhatsApp Cloud API Message History</h3>
        <DataTable
          columns={messageCols}
          rows={data?.messages || []}
          rowKey={(m) => m.id}
          isLoading={loading}
          emptyTitle="No WhatsApp test messages sent yet"
          emptyDescription="Use Send Test WhatsApp Message above to trigger a real Meta Cloud API request."
        />
      </div>
    </section>
  );
}
