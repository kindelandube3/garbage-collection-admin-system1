"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ErrorBanner, FormField, StatCard, StatusBadge } from "@/components/ui";
import { formatCurrency } from "@/lib/format";

type Tab = "overview" | "bills" | "pay" | "payments" | "schedule" | "drivers" | "support" | "notifications" | "profile";

interface PortalData {
  account: { fullName: string; customerNumber: string; whatsappNumber: string; email: string; address: string; category: string; collectionFrequency: string; areaName: string; collectionDay: string; planName: string; monthlyRate: number; isActive: boolean; portal: { last_login_at?: string | null; is_activated?: boolean } | null; };
  totals: { totalBilled: number; totalPaid: number; currentBalance: number };
  bills: Array<{ id: string; billing_month: string; amount_due: number; amount_paid: number; balance: number; due_date: string; status: string }>;
  payments: Array<{ id: string; amount: number; method: string; reference: string | null; created_at: string; billing_month?: string }>;
  paymentSubmissions: Array<{ id: string; bill_id: string; amount: number; method: string; reference: string | null; status: string; created_at: string }>;
  schedules: Array<{ id: string; title: string; collection_day: string; recurrence: string; start_time: string; vehicle_label: string; driver_name: string }>;
  nextCollectionDate: string | null;
  drivers: Array<{ id: string; full_name: string; role_type: string; area_name: string; vehicle_label: string; vehicle_name: string }>;
  recentCollections: Array<{ id: string; reference_code: string; scheduled_date: string; status: string; vehicle_label: string; driver_name: string }>;
  complaints: Array<{ id: string; reference_code: string; category: string; priority: string; description: string; status: string; customer_visible_response: string | null; resolution_notes: string | null; created_at: string }>;
  requests: Array<{ id: string; reference_code: string; category: string; priority: string; requested_date: string; status: string; notes: string | null; customer_visible_response: string | null; created_at: string }>;
  notifications: Array<{ id: string; type: string; title: string; message: string; is_read: boolean; created_at: string }>;
}

const tabs: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "bills", label: "My Bills" },
  { key: "pay", label: "Make Payment" },
  { key: "payments", label: "Payment History" },
  { key: "schedule", label: "Collection Schedule" },
  { key: "drivers", label: "Drivers & Team" },
  { key: "support", label: "Support" },
  { key: "notifications", label: "Notifications" },
  { key: "profile", label: "My Profile" },
];

function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  return v.slice(0, 10);
}

export default function PortalAccountPage() {
  const router = useRouter();
  const [data, setData] = useState<PortalData | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // payment form
  const [billId, setBillId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("mobile_money");
  const [reference, setReference] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  // support form
  const [supportType, setSupportType] = useState<"request" | "complaint">("request");
  const [supportCategory, setSupportCategory] = useState("extra_pickup");
  const [supportDesc, setSupportDesc] = useState("");
  const [supportDate, setSupportDate] = useState(new Date().toISOString().slice(0, 10));
  const [submittingSupport, setSubmittingSupport] = useState(false);

  // profile
  const [profilePhone, setProfilePhone] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/account", { cache: "no-store" });
      const json = (await res.json()) as PortalData & { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load portal");
      setData(json);
      setProfilePhone(json.account.whatsappNumber || "");
      setProfileEmail(json.account.email || "");
      const firstUnpaid = json.bills.find((b) => b.status !== "paid");
      if (firstUnpaid) { setBillId(firstUnpaid.id); setAmount(String(firstUnpaid.balance)); }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load portal");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function logout() {
    await fetch("/api/portal/auth/logout", { method: "POST" });
    router.push("/portal");
    router.refresh();
  }

  async function submitPayment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setNotice(null); setSubmittingPay(true);
    try {
      const res = await fetch("/api/portal/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ billId, amount: Number(amount), method, reference, notes: payNotes }) });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) throw new Error(json.error || "Payment submission failed");
      setNotice(json.message || "Payment submitted for verification.");
      setPayNotes(""); setReference("");
      await load();
      setTab("payments");
    } catch (err) { setError(err instanceof Error ? err.message : "Payment submission failed"); }
    finally { setSubmittingPay(false); }
  }

  async function submitSupport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setNotice(null); setSubmittingSupport(true);
    try {
      const res = await fetch("/api/portal/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: supportType, category: supportCategory, description: supportDesc, requestedDate: supportDate }) });
      const json = (await res.json()) as { error?: string; request?: { reference_code?: string }; complaint?: { reference_code?: string } };
      if (!res.ok) throw new Error(json.error || "Submission failed");
      const ref = json.request?.reference_code || json.complaint?.reference_code || "";
      setNotice(`${supportType === "complaint" ? "Complaint" : "Request"} submitted${ref ? ` (Ref: ${ref})` : ""}.`);
      setSupportDesc("");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Submission failed"); }
    finally { setSubmittingSupport(false); }
  }

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setNotice(null); setSavingProfile(true);
    try {
      const res = await fetch("/api/portal/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: profilePassword, whatsappNumber: profilePhone, email: profileEmail }) });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Profile update failed");
      setNotice("Contact details updated.");
      setProfilePassword("");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Profile update failed"); }
    finally { setSavingProfile(false); }
  }

  async function markNotificationsRead() {
    await fetch("/api/portal/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) });
    await load();
  }

  const unread = data?.notifications.filter((n) => !n.is_read).length || 0;
  const unpaidBills = data?.bills.filter((b) => b.status !== "paid") || [];

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--color-bg)" }}>
      <header className="eco-sidebar border-b" style={{ backgroundColor: "var(--color-sidebar)", borderColor: "var(--color-border)" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/portal/account"><BrandLogo variant="compact" tone="light" /></Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs sm:inline" style={{ color: "rgba(255,255,255,0.8)" }}>{data?.account.customerNumber}</span>
            <button type="button" onClick={() => void logout()} className="eco-btn-secondary px-3.5 py-2 text-xs">Sign out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--color-primary-soft)" }}>Customer Self-Service Portal</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Welcome{data ? `, ${data.account.fullName.split(" ")[0]}` : ""}</h1>
            <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>Manage your bills, payments, collection schedule, and service requests.</p>
          </div>
          {data && <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>Account <span className="font-mono-numeric font-semibold" style={{ color: "var(--color-text)" }}>{data.account.customerNumber}</span></div>}
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void load()} />}
        {notice && <div className="rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: "var(--color-success-bg)", borderColor: "var(--color-success-border)", color: "var(--color-success-text)" }}>{notice}</div>}

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)} className={tab === t.key ? "eco-btn-primary px-3 py-2 text-xs" : "eco-btn-secondary px-3 py-2 text-xs"}>
              {t.label}{t.key === "notifications" && unread > 0 ? ` (${unread})` : ""}
            </button>
          ))}
        </div>

        {loading && <div className="eco-card p-8 text-sm" style={{ color: "var(--color-text-muted)" }}>Loading your account...</div>}

        {data && tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Current Balance" value={formatCurrency(data.totals.currentBalance)} badgeLabel={data.totals.currentBalance === 0 ? "Up to date" : "Balance due"} badgeTone={data.totals.currentBalance === 0 ? "success" : "warning"} />
              <StatCard label="Next Collection" value={data.nextCollectionDate || data.account.collectionDay || "Not scheduled"} badgeLabel={data.account.collectionDay || "No day set"} badgeTone="info" />
              <StatCard label="Total Paid" value={formatCurrency(data.totals.totalPaid)} badgeTone="success" />
              <StatCard label="Notifications" value={String(unread)} badgeLabel={unread > 0 ? "Unread" : "All read"} badgeTone={unread > 0 ? "warning" : "neutral"} />
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="eco-card p-6">
                <h2 className="text-base font-bold">Account summary</h2>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Name</dt><dd className="font-medium">{data.account.fullName}</dd></div>
                  <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Customer number</dt><dd className="font-mono-numeric font-medium">{data.account.customerNumber}</dd></div>
                  <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Area</dt><dd>{data.account.areaName || "—"}</dd></div>
                  <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Collection day</dt><dd>{data.account.collectionDay || "—"}</dd></div>
                  <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Plan</dt><dd>{data.account.planName || "—"}</dd></div>
                  <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Account status</dt><dd><StatusBadge label={data.account.isActive ? "Active" : "Inactive"} tone={data.account.isActive ? "success" : "danger"} /></dd></div>
                </dl>
              </section>
              <section className="eco-card p-6">
                <h2 className="text-base font-bold">Recent bills</h2>
                <div className="mt-4 space-y-3">
                  {data.bills.slice(0, 5).map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-3 border-b pb-3 text-sm last:border-0 last:pb-0" style={{ borderColor: "var(--color-border)" }}>
                      <div><p className="font-mono-numeric font-medium">{b.billing_month}</p><p className="text-xs" style={{ color: "var(--color-text-muted)" }}>Due {b.due_date}</p></div>
                      <div className="flex items-center gap-3"><span className="font-mono-numeric">{formatCurrency(b.balance)}</span><StatusBadge label={b.status.replace("_", " ")} tone={b.status === "paid" ? "success" : b.status === "part_paid" ? "warning" : "danger"} /></div>
                    </div>
                  ))}
                  {data.bills.length === 0 && <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No bills yet.</p>}
                </div>
              </section>
            </div>
          </div>
        )}

        {data && tab === "bills" && (
          <section className="eco-card p-6">
            <h2 className="text-base font-bold">My Bills</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}><th className="py-2 pr-3">Month</th><th className="py-2 pr-3">Due date</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">Paid</th><th className="py-2 pr-3">Balance</th><th className="py-2">Status</th></tr></thead>
                <tbody>
                  {data.bills.map((b) => (
                    <tr key={b.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                      <td className="py-3 pr-3 font-mono-numeric">{b.billing_month}</td>
                      <td className="py-3 pr-3">{b.due_date}</td>
                      <td className="py-3 pr-3 font-mono-numeric">{formatCurrency(b.amount_due)}</td>
                      <td className="py-3 pr-3 font-mono-numeric">{formatCurrency(b.amount_paid)}</td>
                      <td className="py-3 pr-3 font-mono-numeric font-semibold">{formatCurrency(b.balance)}</td>
                      <td className="py-3"><StatusBadge label={b.status.replace("_", " ")} tone={b.status === "paid" ? "success" : b.status === "part_paid" ? "warning" : "danger"} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.bills.length === 0 && <p className="mt-4 text-sm" style={{ color: "var(--color-text-muted)" }}>No bills found.</p>}
            </div>
          </section>
        )}

        {data && tab === "pay" && (
          <section className="eco-card max-w-2xl p-6">
            <h2 className="text-base font-bold">Make a payment</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>Submit a payment for verification. Your balance updates after the service provider confirms the payment.</p>
            <form onSubmit={(e) => void submitPayment(e)} className="mt-5 space-y-4">
              <FormField id="bill" label="Bill" required>
                <select id="bill" value={billId} onChange={(e) => { setBillId(e.target.value); const b = unpaidBills.find(x=>x.id===e.target.value); if(b) setAmount(String(b.balance)); }} className="eco-input w-full px-3.5 py-2.5 text-sm">
                  <option value="">Select a bill</option>
                  {unpaidBills.map((b) => <option key={b.id} value={b.id}>{b.billing_month} — balance {formatCurrency(b.balance)}</option>)}
                </select>
              </FormField>
              <FormField id="amount" label="Amount" required>
                <input id="amount" type="number" min="0.01" step="0.01" required value={amount} onChange={(e)=>setAmount(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <FormField id="method" label="Payment method" required>
                <select id="method" value={method} onChange={(e)=>setMethod(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm">
                  <option value="mobile_money">Mobile money</option>
                  <option value="bank">Bank transfer</option>
                  <option value="cash">Cash (office/agent)</option>
                  <option value="other">Other</option>
                </select>
              </FormField>
              <FormField id="ref" label="Payment reference / transaction ID">
                <input id="ref" type="text" value={reference} onChange={(e)=>setReference(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" placeholder="e.g. MTN/Mpesa/Bank reference" />
              </FormField>
              <FormField id="pnotes" label="Note (optional)">
                <input id="pnotes" type="text" value={payNotes} onChange={(e)=>setPayNotes(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <button type="submit" disabled={submittingPay || !billId} className="eco-btn-primary px-4 py-2.5 text-sm">{submittingPay ? "Submitting..." : "Submit payment for verification"}</button>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>No card details are collected here. Online gateway processing is enabled only when a configured payment provider is available.</p>
            </form>
          </section>
        )}

        {data && tab === "payments" && (
          <div className="space-y-6">
            <section className="eco-card p-6">
              <h2 className="text-base font-bold">Confirmed payments</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs uppercase tracking-wide" style={{ color: "var(--color-text-muted)" }}><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Month</th><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Reference</th><th className="py-2">Amount</th></tr></thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                        <td className="py-3 pr-3">{fmtDate(p.created_at)}</td>
                        <td className="py-3 pr-3 font-mono-numeric">{p.billing_month || "—"}</td>
                        <td className="py-3 pr-3">{p.method.replace("_"," ")}</td>
                        <td className="py-3 pr-3 font-mono-numeric text-xs">{p.reference || "—"}</td>
                        <td className="py-3 font-mono-numeric font-semibold">{formatCurrency(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.payments.length === 0 && <p className="mt-4 text-sm" style={{ color: "var(--color-text-muted)" }}>No confirmed payments yet.</p>}
              </div>
            </section>
            <section className="eco-card p-6">
              <h2 className="text-base font-bold">Payment submissions</h2>
              <div className="mt-4 space-y-3">
                {data.paymentSubmissions.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 text-sm last:border-0" style={{ borderColor: "var(--color-border)" }}>
                    <div><p className="font-medium">{formatCurrency(s.amount)} <span className="font-normal" style={{ color: "var(--color-text-muted)" }}>({s.method.replace("_"," ")})</span></p><p className="text-xs font-mono-numeric" style={{ color: "var(--color-text-muted)" }}>{fmtDate(s.created_at)} {s.reference ? `• ${s.reference}` : ""}</p></div>
                    <StatusBadge label={s.status} tone={s.status === "verified" ? "success" : s.status === "rejected" ? "danger" : "warning"} />
                  </div>
                ))}
                {data.paymentSubmissions.length === 0 && <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No submissions yet.</p>}
              </div>
            </section>
          </div>
        )}

        {data && tab === "schedule" && (
          <div className="space-y-6">
            <section className="eco-card p-6">
              <h2 className="text-base font-bold">Collection schedule</h2>
              <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>Area: <span className="font-medium" style={{ color: "var(--color-text)" }}>{data.account.areaName || "Not assigned"}</span> • Collection day: <span className="font-medium" style={{ color: "var(--color-text)" }}>{data.account.collectionDay || "Not scheduled"}</span> • Next: <span className="font-mono-numeric font-medium" style={{ color: "var(--color-text)" }}>{data.nextCollectionDate || "—"}</span></p>
              <div className="mt-4 space-y-3">
                {data.schedules.map((s) => (
                  <div key={s.id} className="rounded-xl border p-4 text-sm" style={{ borderColor: "var(--color-border)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{s.title}</p>
                      <StatusBadge label={s.collection_day} tone="info" />
                    </div>
                    <p className="mt-1 text-xs" style={{ color: "var(--color-text-muted)" }}>{s.recurrence} • starts {s.start_time} • vehicle {s.vehicle_label} • driver {s.driver_name}</p>
                  </div>
                ))}
                {data.schedules.length === 0 && <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No active schedule has been assigned to your area yet.</p>}
              </div>
            </section>
            <section className="eco-card p-6">
              <h2 className="text-base font-bold">Recent collections in your area</h2>
              <div className="mt-4 space-y-2">
                {data.recentCollections.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-2 text-sm last:border-0" style={{ borderColor: "var(--color-border)" }}>
                    <div><p className="font-mono-numeric text-xs">{c.reference_code}</p><p style={{ color: "var(--color-text-muted)" }}>{c.scheduled_date} • {c.driver_name || "Team"} {c.vehicle_label ? `(${c.vehicle_label})` : ""}</p></div>
                    <StatusBadge label={c.status.replace("_"," ")} tone={c.status === "completed" ? "success" : c.status === "missed" ? "danger" : "warning"} />
                  </div>
                ))}
                {data.recentCollections.length === 0 && <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No recent collection records for this area.</p>}
              </div>
            </section>
          </div>
        )}

        {data && tab === "drivers" && (
          <section className="eco-card p-6">
            <h2 className="text-base font-bold">Drivers & collection team</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>Assigned to your area ({data.account.areaName || "—"}). Contact details are managed by your service provider.</p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {data.drivers.map((d) => (
                <div key={d.id} className="rounded-xl border p-4" style={{ borderColor: "var(--color-border)" }}>
                  <p className="font-semibold">{d.full_name}</p>
                  <p className="mt-1 text-xs capitalize" style={{ color: "var(--color-text-muted)" }}>{d.role_type.replace("_"," ")}</p>
                  <p className="mt-2 text-sm">Vehicle: <span className="font-mono-numeric">{d.vehicle_label}</span> {d.vehicle_name ? `(${d.vehicle_name})` : ""}</p>
                  <p className="mt-1 text-xs" style={{ color: "var(--color-text-muted)" }}>Area: {d.area_name}</p>
                </div>
              ))}
            </div>
            {data.drivers.length === 0 && <p className="mt-4 text-sm" style={{ color: "var(--color-text-muted)" }}>No collection team is assigned to your area yet.</p>}
          </section>
        )}

        {data && tab === "support" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="eco-card p-6">
              <h2 className="text-base font-bold">Submit a request or complaint</h2>
              <form onSubmit={(e) => void submitSupport(e)} className="mt-4 space-y-4">
                <FormField id="stype" label="Type">
                  <select id="stype" value={supportType} onChange={(e)=>{ const v = e.target.value as "request"|"complaint"; setSupportType(v); setSupportCategory(v==="complaint"?"missed_collection":"extra_pickup"); }} className="eco-input w-full px-3.5 py-2.5 text-sm">
                    <option value="request">Service request</option>
                    <option value="complaint">Complaint</option>
                  </select>
                </FormField>
                <FormField id="scat" label="Category">
                  <select id="scat" value={supportCategory} onChange={(e)=>setSupportCategory(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm">
                    {supportType === "complaint" ? (
                      <>
                        <option value="missed_collection">Missed collection</option>
                        <option value="billing_dispute">Billing dispute</option>
                        <option value="damaged_bin">Damaged bin</option>
                        <option value="service_delay">Service delay</option>
                        <option value="other">Other</option>
                      </>
                    ) : (
                      <>
                        <option value="extra_pickup">Extra pickup</option>
                        <option value="bulk_waste">Bulk waste</option>
                        <option value="missed_followup">Missed collection follow-up</option>
                        <option value="recycling">Recycling</option>
                        <option value="commercial_bin">Commercial bin</option>
                      </>
                    )}
                  </select>
                </FormField>
                {supportType === "request" && (
                  <FormField id="sdate" label="Requested date">
                    <input id="sdate" type="date" value={supportDate} onChange={(e)=>setSupportDate(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
                  </FormField>
                )}
                <FormField id="sdesc" label="Details" required>
                  <textarea id="sdesc" required rows={4} value={supportDesc} onChange={(e)=>setSupportDesc(e.target.value)} className="eco-input w-full p-3 text-sm" placeholder="Describe the issue or request..." />
                </FormField>
                <button type="submit" disabled={submittingSupport} className="eco-btn-primary px-4 py-2.5 text-sm">{submittingSupport ? "Submitting..." : "Submit"}</button>
              </form>
            </section>
            <section className="eco-card p-6">
              <h2 className="text-base font-bold">Your requests & complaints</h2>
              <div className="mt-4 space-y-3">
                {data.requests.map((r) => (
                  <div key={r.id} className="rounded-xl border p-3 text-sm" style={{ borderColor: "var(--color-border)" }}>
                    <div className="flex items-center justify-between gap-2"><span className="font-mono-numeric text-xs">{r.reference_code}</span><StatusBadge label={r.status.replace("_"," ")} tone={r.status === "completed" ? "success" : r.status === "cancelled" || r.status === "rejected" ? "danger" : "warning"} /></div>
                    <p className="mt-1 font-medium">{r.category.replace("_"," ")}</p>
                    <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>{r.requested_date} • {r.notes || ""}</p>
                    {r.customer_visible_response && <p className="mt-2 text-xs" style={{ color: "var(--color-primary-soft)" }}>Response: {r.customer_visible_response}</p>}
                  </div>
                ))}
                {data.complaints.map((c) => (
                  <div key={c.id} className="rounded-xl border p-3 text-sm" style={{ borderColor: "var(--color-border)" }}>
                    <div className="flex items-center justify-between gap-2"><span className="font-mono-numeric text-xs">{c.reference_code}</span><StatusBadge label={c.status.replace("_"," ")} tone={c.status === "resolved" || c.status === "closed" ? "success" : "warning"} /></div>
                    <p className="mt-1 font-medium">{c.category.replace("_"," ")}</p>
                    <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>{c.description}</p>
                    {(c.customer_visible_response || c.resolution_notes) && <p className="mt-2 text-xs" style={{ color: "var(--color-primary-soft)" }}>Response: {c.customer_visible_response || c.resolution_notes}</p>}
                  </div>
                ))}
                {data.requests.length === 0 && data.complaints.length === 0 && <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No requests or complaints yet.</p>}
              </div>
            </section>
          </div>
        )}

        {data && tab === "notifications" && (
          <section className="eco-card p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold">Notifications</h2>
              <button type="button" onClick={() => void markNotificationsRead()} className="eco-btn-secondary px-3 py-2 text-xs">Mark all read</button>
            </div>
            <div className="mt-4 space-y-3">
              {data.notifications.map((n) => (
                <div key={n.id} className="rounded-xl border p-4" style={{ borderColor: "var(--color-border)", backgroundColor: n.is_read ? "transparent" : "var(--color-surface-elevated)" }}>
                  <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{n.title}</p><span className="text-xs" style={{ color: "var(--color-text-muted)" }}>{fmtDate(n.created_at)}</span></div>
                  <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>{n.message}</p>
                </div>
              ))}
              {data.notifications.length === 0 && <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No notifications yet.</p>}
            </div>
          </section>
        )}

        {data && tab === "profile" && (
          <section className="eco-card max-w-2xl p-6">
            <h2 className="text-base font-bold">My profile</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Full name</dt><dd className="font-medium">{data.account.fullName}</dd></div>
              <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Customer number</dt><dd className="font-mono-numeric font-medium">{data.account.customerNumber}</dd></div>
              <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Address</dt><dd>{data.account.address || "—"}</dd></div>
              <div className="flex justify-between gap-4"><dt style={{ color: "var(--color-text-muted)" }}>Area</dt><dd>{data.account.areaName || "—"}</dd></div>
            </dl>
            <p className="mt-4 text-xs" style={{ color: "var(--color-text-muted)" }}>Name, address, area, and account ownership changes require administrator assistance.</p>
            <form onSubmit={(e) => void saveProfile(e)} className="mt-5 space-y-4">
              <FormField id="pphone" label="Phone / WhatsApp number">
                <input id="pphone" type="text" value={profilePhone} onChange={(e)=>setProfilePhone(e.target.value)} className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <FormField id="pemail" label="Email address">
                <input id="pemail" type="email" value={profileEmail} onChange={(e)=>setProfileEmail(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <FormField id="ppass" label="Current password (required to save changes)" required>
                <input id="ppass" type="password" required value={profilePassword} onChange={(e)=>setProfilePassword(e.target.value)} className="eco-input w-full px-3.5 py-2.5 text-sm" />
              </FormField>
              <button type="submit" disabled={savingProfile} className="eco-btn-primary px-4 py-2.5 text-sm">{savingProfile ? "Saving..." : "Save contact details"}</button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
