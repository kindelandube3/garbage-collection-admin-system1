"use client";

import { useCallback, useEffect, useState } from "react";
import { DataTable, type DataTableColumn, ErrorBanner, FormField, StatusBadge } from "@/components/ui";

interface CustomerOption { id: string; full_name: string; whatsapp_number: string; customer_number?: string | null; }
interface PortalAccount {
  id: string;
  customer_id: string;
  customer_number: string;
  is_active: boolean;
  is_activated: boolean;
  last_login_at: string | null;
  invitation_sent_at: string | null;
  customer_name?: string;
  customer_phone?: string;
}

export function CustomerPortalAccountsPanel() {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [accounts, setAccounts] = useState<PortalAccount[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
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

  useEffect(() => { void load(); }, [load]);

  async function generate(purpose: "activation" | "password_reset") {
    if (!customerId) { setError("Select a customer first."); return; }
    setBusy(true); setError(null); setMessage(null); setLink(null);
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
    } finally { setBusy(false); }
  }

  async function createDirect() {
    if (!customerId) { setError("Select a customer first."); return; }
    if (directPassword.length < 8) { setError("Password must be at least 8 characters."); return; }
    setBusy(true); setError(null); setMessage(null); setLink(null);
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
    } finally { setBusy(false); }
  }

  async function toggleActive(account: PortalAccount) {
    setBusy(true); setError(null); setMessage(null);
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

  async function copyLink() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setMessage("Link copied to clipboard."); }
    catch { setMessage("Copy failed. Select and copy the link manually."); }
  }

  const selectedCustomer = customers.find((c) => c.id === customerId) || null;
  const selectedHasAccount = Boolean(selectedCustomer?.customer_number);

  const cols: DataTableColumn<PortalAccount>[] = [
    { key: "customer", header: "Customer", render: (a) => (<div><p className="font-semibold">{a.customer_name || "Customer"}</p><p className="text-xs" style={{ color: "var(--color-text-muted)" }}>{a.customer_phone || ""}</p></div>) },
    { key: "number", header: "Customer No.", render: (a) => <span className="font-mono-numeric text-xs font-semibold">{a.customer_number}</span> },
    { key: "activated", header: "Activation", render: (a) => <StatusBadge label={a.is_activated ? "Activated" : "Not activated"} tone={a.is_activated ? "success" : "warning"} /> },
    { key: "status", header: "Portal Access", render: (a) => <StatusBadge label={a.is_active ? "Enabled" : "Disabled"} tone={a.is_active ? "success" : "danger"} /> },
    { key: "last", header: "Last Login", render: (a) => <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{a.last_login_at ? a.last_login_at.slice(0, 16).replace("T", " ") : "—"}</span> },
    { key: "actions", header: "Action", align: "right", render: (a) => <button type="button" disabled={busy} onClick={() => void toggleActive(a)} className="eco-btn-secondary px-3 py-1 text-xs">{a.is_active ? "Disable" : "Enable"}</button> },
  ];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Customer Portal Accounts</h2>
        <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>Generate customer numbers, create portal access, and share secure activation/reset links.</p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {message && <div className="rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: "var(--color-success-bg)", borderColor: "var(--color-success-border)", color: "var(--color-success-text)" }}>{message}</div>}

      <div className="eco-card p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <FormField id="portal-customer" label="Select customer">
              <select id="portal-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm">
                <option value="">Select customer...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.whatsapp_number}){c.customer_number ? ` - ${c.customer_number}` : ""}</option>)}
              </select>
            </FormField>
          </div>
          <div className="flex items-end gap-2">
            <button type="button" disabled={busy || !customerId} onClick={() => void generate("activation")} className="eco-btn-primary px-4 py-2.5 text-xs">Generate activation link</button>
            <button type="button" disabled={busy || !customerId} onClick={() => void generate("password_reset")} className="eco-btn-secondary px-4 py-2.5 text-xs">Reset link</button>
          </div>
        </div>
        {link && (
          <div className="mt-4 rounded-xl border p-3" style={{ borderColor: "var(--color-border)", backgroundColor: "var(--color-surface-elevated)" }}>
            <p className="text-xs font-semibold">Secure link (share with customer)</p>
            <p className="mt-1 break-all font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>{link}</p>
            <button type="button" onClick={() => void copyLink()} className="eco-btn-secondary mt-2 px-3 py-1.5 text-xs">Copy link</button>
            <p className="mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>No SMS/email provider is configured by default; this link is shown for secure manual delivery.</p>
          </div>
        )}

        <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
          <p className="text-xs font-semibold">Create account with password (no activation link)</p>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField id="portal-direct-password" label={selectedHasAccount ? "New password (min 8 characters)" : "Initial password (min 8 characters)"}>
                <div className="flex gap-2">
                  <input
                    id="portal-direct-password"
                    type={showPassword ? "text" : "password"}
                    minLength={8}
                    maxLength={128}
                    value={directPassword}
                    onChange={(e) => setDirectPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Set a password to share with the customer"
                    className="eco-input w-full px-3.5 py-2.5 text-sm"
                  />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="eco-btn-secondary px-3 py-2 text-xs">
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
                className="eco-btn-primary px-4 py-2.5 text-xs"
              >
                {selectedHasAccount ? "Set password directly" : "Create account with password"}
              </button>
            </div>
          </div>
          <p className="mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
            Creates the portal account (and assigns a customer number if new) and activates it immediately with this password. The customer signs in at <span className="font-mono-numeric">/portal</span> with their customer number and password. The password is stored hashed and is never shown again, and any outstanding activation/reset links for this account stop working.
          </p>
        </div>
      </div>

      <DataTable columns={cols} rows={accounts} rowKey={(a) => a.id} isLoading={loading} emptyTitle="No portal accounts yet" emptyDescription="Generate an activation link or create an account with a password to give a customer portal access." />
    </section>
  );
}
