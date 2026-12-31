"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  DataTable,
  type DataTableColumn,
  ErrorBanner,
  FormField,
  StatusBadge,
} from "@/components/ui";

interface CustomerOption {
  id: string;
  full_name: string;
  whatsapp_number: string;
  customer_number?: string | null;
}

interface PortalAccount {
  id: string;
  customer_id: string;
  customer_number: string;
  is_active: boolean;
  is_activated: boolean;
  must_change_password?: boolean;
  created_at?: string;
  last_login_at: string | null;
  invitation_sent_at: string | null;
  customer_name?: string;
  customer_phone?: string;
}

interface IssuedCredentials {
  customerName: string;
  customerNumber: string;
  temporaryPassword: string;
  createdAt: string;
  statusLabel: string;
}

export function CustomerPortalAccountsPanel() {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [accounts, setAccounts] = useState<PortalAccount[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [directPassword, setDirectPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [custRes, acctRes] = await Promise.all([
        fetch("/api/customers?page=1&pageSize=200", { cache: "no-store" }),
        fetch("/api/admin/customer-portal", { cache: "no-store" }),
      ]);
      const custJson = (await custRes.json()) as { items?: CustomerOption[]; error?: string };
      const acctJson = (await acctRes.json()) as { accounts?: PortalAccount[]; error?: string };
      if (!custRes.ok) throw new Error(custJson.error || "Failed to load customers");
      if (!acctRes.ok) throw new Error(acctJson.error || "Failed to load portal accounts");
      setCustomers(custJson.items || []);
      setAccounts(acctJson.accounts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load portal accounts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function generateCredentialsFor(targetCustomerId: string) {
    if (!targetCustomerId) {
      setError("Select a customer first.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    setLink(null);
    setIssued(null);
    try {
      const res = await fetch("/api/admin/customer-portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: targetCustomerId, mode: "generate" }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        temporaryPassword?: string;
        account?: PortalAccount;
      };
      if (!res.ok) throw new Error(json.error || "Failed to generate credentials");

      if (json.account && json.temporaryPassword) {
        const cust = customers.find((c) => c.id === targetCustomerId);
        setIssued({
          customerName: json.account.customer_name || cust?.full_name || "Customer",
          customerNumber: json.account.customer_number,
          temporaryPassword: json.temporaryPassword,
          createdAt: json.account.created_at || new Date().toISOString(),
          statusLabel: "Active — Password change required on first login",
        });
      }
      setMessage(json.message || "Temporary credentials generated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate credentials");
    } finally {
      setBusy(false);
    }
  }

  async function generate(purpose: "activation" | "password_reset") {
    if (!customerId) {
      setError("Select a customer first.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    setLink(null);
    setIssued(null);
    try {
      const res = await fetch("/api/admin/customer-portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, purpose }),
      });
      const json = (await res.json()) as { error?: string; link?: string; message?: string };
      if (!res.ok) throw new Error(json.error || "Failed to generate link");
      setLink(json.link || null);
      setMessage(json.message || "Secure link generated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate link");
    } finally {
      setBusy(false);
    }
  }

  async function createDirect() {
    if (!customerId) {
      setError("Select a customer first.");
      return;
    }
    if (directPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    setLink(null);
    setIssued(null);
    try {
      const res = await fetch("/api/admin/customer-portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, mode: "direct", password: directPassword }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(json.error || "Failed to create portal account");
      setDirectPassword("");
      setMessage(json.message || "Portal account is ready.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create portal account");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(account: PortalAccount) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/customer-portal/${account.customer_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !account.is_active }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update account");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account");
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    if (!issued) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const payload = [
      `invcflow Customer Portal Credentials`,
      `Customer: ${issued.customerName}`,
      `Customer ID: ${issued.customerNumber}`,
      `Temporary Password: ${issued.temporaryPassword}`,
      origin ? `Portal Sign In: ${origin}/portal` : `Portal Sign In: /portal`,
      `Note: You will be required to change this temporary password on first sign-in.`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(payload);
      setMessage("Customer ID and temporary password copied to clipboard.");
    } catch {
      setMessage("Copy failed. Please select and copy the credentials manually.");
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied to clipboard.");
    } catch {
      setMessage("Copy failed. Select and copy the link manually.");
    }
  }

  const selectedCustomer = customers.find((c) => c.id === customerId) || null;
  const selectedHasAccount = Boolean(selectedCustomer?.customer_number);

  const cols: DataTableColumn<PortalAccount>[] = [
    {
      key: "customer",
      header: "Customer",
      render: (a) => (
        <div>
          <p className="font-semibold">{a.customer_name || "Customer"}</p>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            {a.customer_phone || ""}
          </p>
        </div>
      ),
    },
    {
      key: "number",
      header: "Customer ID",
      render: (a) => (
        <span className="font-mono-numeric text-xs font-semibold">{a.customer_number}</span>
      ),
    },
    {
      key: "activated",
      header: "Account Status",
      render: (a) => (
        <StatusBadge
          label={
            a.must_change_password
              ? "Temp password (must change)"
              : a.is_activated
                ? "Activated"
                : "Pending activation"
          }
          tone={a.must_change_password ? "info" : a.is_activated ? "success" : "warning"}
        />
      ),
    },
    {
      key: "status",
      header: "Portal Access",
      render: (a) => (
        <StatusBadge
          label={a.is_active ? "Enabled" : "Disabled"}
          tone={a.is_active ? "success" : "danger"}
        />
      ),
    },
    {
      key: "created",
      header: "Created",
      render: (a) => (
        <span className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>
          {a.created_at ? a.created_at.slice(0, 10) : "—"}
        </span>
      ),
    },
    {
      key: "last",
      header: "Last Login",
      render: (a) => (
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {a.last_login_at ? a.last_login_at.slice(0, 16).replace("T", " ") : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (a) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void generateCredentialsFor(a.customer_id)}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            Reset Credentials
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void toggleActive(a)}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            {a.is_active ? "Disable" : "Enable"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Customer Portal Credentials & Accounts</h2>
          <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
            Automatically generate unique Customer IDs (e.g.{" "}
            <span className="font-mono-numeric">INV-2026-0001</span>) and one-time temporary
            passwords that customers must replace on first login.
          </p>
        </div>
        <Link href="/customers" className="eco-btn-secondary px-3.5 py-2 text-xs">
          + Register New Customer
        </Link>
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

      <div className="eco-card p-5">
        {/* Primary workflow: Auto-generate Customer ID + Temporary Password */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <FormField id="portal-customer" label="Select registered customer">
              <select
                id="portal-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.whatsapp_number})
                    {c.customer_number ? ` — ${c.customer_number}` : ""}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <button
              type="button"
              disabled={busy || !customerId}
              onClick={() => void generateCredentialsFor(customerId)}
              className="eco-btn-primary px-4 py-2.5 text-xs"
            >
              {selectedHasAccount ? "Regenerate Temp Credentials" : "Generate Credentials"}
            </button>
            <button
              type="button"
              disabled={busy || !customerId}
              onClick={() => void generate("activation")}
              className="eco-btn-secondary px-3 py-2.5 text-xs"
            >
              Activation Link
            </button>
            <button
              type="button"
              disabled={busy || !customerId}
              onClick={() => void generate("password_reset")}
              className="eco-btn-secondary px-3 py-2.5 text-xs"
            >
              Reset Link
            </button>
          </div>
        </div>

        {/* One-time secure credentials display card */}
        {issued && (
          <div
            className="eco-animate-enter mt-5 rounded-xl border p-4"
            style={{
              borderColor: "var(--color-border-strong)",
              backgroundColor: "rgba(213, 225, 239, 0.42)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider">
                One-Time Customer Credentials Issued
              </p>
              <button
                type="button"
                onClick={() => void copyCredentials()}
                className="eco-btn-primary px-3.5 py-1.5 text-xs"
              >
                Copy Credentials
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  Customer Name
                </p>
                <p className="text-sm font-semibold">{issued.customerName}</p>
              </div>
              <div>
                <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  Customer ID
                </p>
                <p className="font-mono-numeric text-sm font-bold">{issued.customerNumber}</p>
              </div>
              <div>
                <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  Temporary Password (shown once)
                </p>
                <p className="font-mono-numeric text-sm font-bold">{issued.temporaryPassword}</p>
              </div>
              <div>
                <p className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                  Status & Issued Date
                </p>
                <p className="text-xs font-medium">
                  {issued.statusLabel} ({issued.createdAt.slice(0, 10)})
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--color-text-muted)" }}>
              Security notice: This temporary password is stored only as an irreversible hash and
              will not be displayed again. The customer will be required to set a new password on
              first sign-in at <span className="font-mono-numeric">/portal</span>.
            </p>
          </div>
        )}

        {link && (
          <div
            className="mt-4 rounded-xl border p-3"
            style={{
              borderColor: "var(--color-border)",
              backgroundColor: "rgba(213, 225, 239, 0.35)",
            }}
          >
            <p className="text-xs font-semibold">Secure link (share with customer)</p>
            <p
              className="mt-1 break-all font-mono-numeric text-xs"
              style={{ color: "var(--color-text-muted)" }}
            >
              {link}
            </p>
            <button
              type="button"
              onClick={() => void copyLink()}
              className="eco-btn-secondary mt-2 px-3 py-1.5 text-xs"
            >
              Copy link
            </button>
          </div>
        )}

        {/* Secondary option: Set custom direct password (preserved for backward compatibility) */}
        <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
          <p className="text-xs font-semibold">
            Or set a custom password directly (no forced reset)
          </p>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField
                id="portal-direct-password"
                label={
                  selectedHasAccount
                    ? "New password (min 8 characters)"
                    : "Initial password (min 8 characters)"
                }
              >
                <div className="flex gap-2">
                  <input
                    id="portal-direct-password"
                    type={showPassword ? "text" : "password"}
                    minLength={8}
                    maxLength={128}
                    value={directPassword}
                    onChange={(e) => setDirectPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Set a custom password to share with the customer"
                    className="eco-input w-full px-3.5 py-2.5 text-sm"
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
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={busy || !customerId || directPassword.length < 8}
                onClick={() => void createDirect()}
                className="eco-btn-secondary px-4 py-2.5 text-xs"
              >
                {selectedHasAccount ? "Set password directly" : "Create account with password"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <DataTable
        columns={cols}
        rows={accounts}
        rowKey={(a) => a.id}
        isLoading={loading}
        emptyTitle="No portal accounts yet"
        emptyDescription="Select a customer above and click Generate Credentials to create their Customer ID and temporary password."
      />
    </section>
  );
}
