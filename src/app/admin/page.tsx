"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
import { CustomerPortalAccountsPanel } from "@/components/admin/CustomerPortalAccountsPanel";
import { PaymentSubmissionsPanel } from "@/components/admin/PaymentSubmissionsPanel";
import { WhatsappTestingPanel } from "@/components/admin/WhatsappTestingPanel";
import {
  DataTable,
  type DataTableColumn,
  ErrorBanner,
  FormField,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui";

type StaffRole =
  | "admin"
  | "finance"
  | "operations"
  | "supervisor"
  | "support"
  | "fleet_manager";

interface StaffRow {
  id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  is_active: boolean;
}

interface CompanyProfile {
  id: string;
  name: string;
  currency: string;
}

interface ActivityItem {
  id: string;
  type: "bill" | "payment" | "message";
  summary: string;
  actor: string;
  timestamp: string;
}

export default function AdminPage() {
  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [companyName, setCompanyName] = useState("");
  const [companyCurrency, setCompanyCurrency] = useState("ZMW");
  const [isSavingCompany, setIsSavingCompany] = useState(false);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<
    "admin" | "finance" | "operations" | "supervisor" | "support" | "fleet_manager"
  >("operations");
  const [staffFormError, setStaffFormError] = useState<string | null>(null);
  const [isSavingStaff, setIsSavingStaff] = useState(false);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const data = (await res.json()) as {
        company?: CompanyProfile;
        staff?: StaffRow[];
        activity?: ActivityItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to load admin panel");
      setCompany(data.company || null);
      if (data.company) {
        setCompanyName(data.company.name);
        setCompanyCurrency(data.company.currency);
      }
      setStaff(data.staff || []);
      setActivity(data.activity || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin panel"
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleSaveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingCompany(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: companyName, currency: companyCurrency }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update company");
      setBanner("Company profile saved.");
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save company");
    } finally {
      setIsSavingCompany(false);
    }
  }

  async function handleCreateStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStaffFormError(null);
    setIsSavingStaff(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to create staff");
      setStaffModalOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setBanner(`Created ${newRole} account for ${newEmail}.`);
      await loadOverview();
    } catch (err) {
      setStaffFormError(
        err instanceof Error ? err.message : "Failed to create staff"
      );
    } finally {
      setIsSavingStaff(false);
    }
  }

  async function handleToggleStaffActive(row: StaffRow) {
    setError(null);
    try {
      const res = await fetch(`/api/staff/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !row.is_active }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update staff");
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update staff");
    }
  }

  const staffCols: DataTableColumn<StaffRow>[] = [
    {
      key: "name",
      header: "Staff Member",
      render: (s) => (
        <div>
          <p className="font-semibold">{s.full_name}</p>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            {s.email}
          </p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (s) => {
        const tone =
          s.role === "admin"
            ? "success"
            : s.role === "finance"
              ? "warning"
              : s.role === "operations"
                ? "info"
                : s.role === "supervisor"
                  ? "info"
                  : s.role === "fleet_manager"
                    ? "neutral"
                    : "neutral";
        const label = s.role.replace("_", " ");
        return <StatusBadge label={label} tone={tone} />;
      },
    },
    {
      key: "status",
      header: "Status",
      render: (s) => (
        <StatusBadge
          label={s.is_active ? "Active" : "Disabled"}
          tone={s.is_active ? "success" : "danger"}
          withDot
        />
      ),
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (s) => (
        <button
          type="button"
          onClick={() => void handleToggleStaffActive(s)}
          className="eco-btn-secondary px-3 py-1 text-xs"
        >
          {s.is_active ? "Disable" : "Enable"}
        </button>
      ),
    },
  ];

  const auditCols: DataTableColumn<ActivityItem>[] = [
    {
      key: "type",
      header: "Module",
      render: (a) => (
        <StatusBadge
          label={a.type}
          tone={
            a.type === "payment"
              ? "success"
              : a.type === "bill"
                ? "warning"
                : "info"
          }
        />
      ),
    },
    {
      key: "summary",
      header: "Activity",
      render: (a) => <span className="text-xs sm:text-sm">{a.summary}</span>,
    },
    {
      key: "actor",
      header: "Staff",
      render: (a) => (
        <span className="text-xs font-medium">{a.actor}</span>
      ),
    },
    {
      key: "time",
      header: "Timestamp",
      align: "right",
      render: (a) => (
        <span
          className="font-mono-numeric text-xs"
          style={{ color: "var(--color-text-muted)" }}
        >
          {a.timestamp.slice(0, 16).replace("T", " ")}
        </span>
      ),
    },
  ];

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Configuration"
          title="Admin, Staff &"
          titleAccent="Audit Trail"
          description="Manage company settings, staff roles and access, and review who created bills, recorded payments, or sent WhatsApp messages."
          actions={
            <button
              type="button"
              onClick={() => {
                setStaffFormError(null);
                setStaffModalOpen(true);
              }}
              className="eco-btn-primary px-4 py-2.5 text-sm"
            >
              + Add Staff User
            </button>
          }
        />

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

        {error && (
          <ErrorBanner message={error} onRetry={() => void loadOverview()} />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Staff Accounts"
            value={String(staff.length)}
            badgeLabel={`${staff.filter((s) => s.is_active).length} active`}
            badgeTone="success"
          />
          <StatCard
            label="Company Currency"
            value={company?.currency || "ZMW"}
            badgeLabel="Tenant profile"
            badgeTone="info"
          />
          <StatCard
            label="Recent Audit Events"
            value={String(activity.length)}
            badgeLabel="Bills, payments & WhatsApp"
            badgeTone="neutral"
          />
        </div>

        {/* Company Profile Settings */}
        <section className="eco-card p-6">
          <h2 className="text-base font-bold">Company Profile</h2>
          <form
            onSubmit={(e) => void handleSaveCompany(e)}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div className="sm:col-span-2">
              <FormField id="co-name" label="Company Name" required>
                <input
                  id="co-name"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="eco-input w-full px-3.5 py-2.5 text-sm"
                />
              </FormField>
            </div>
            <FormField id="co-currency" label="Currency (ISO 3-letter)" required>
              <input
                id="co-currency"
                type="text"
                maxLength={3}
                required
                value={companyCurrency}
                onChange={(e) => setCompanyCurrency(e.target.value.toUpperCase())}
                className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={isSavingCompany}
                className="eco-btn-primary px-4 py-2 text-xs"
              >
                {isSavingCompany ? "Saving..." : "Save Company Profile"}
              </button>
            </div>
          </form>
        </section>

        {/* Staff Accounts */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Staff Accounts</h2>
          <DataTable
            columns={staffCols}
            rows={staff}
            rowKey={(s) => s.id}
            isLoading={isLoading}
          />
        </section>

        <CustomerPortalAccountsPanel />

        <PaymentSubmissionsPanel />

        <WhatsappTestingPanel />

        {/* Audit Trail (Task T3) */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Activity & Audit Trail</h2>
          <DataTable
            columns={auditCols}
            rows={activity}
            rowKey={(a) => a.id}
            isLoading={isLoading}
            emptyTitle="No recorded activity yet"
            emptyDescription="Bills created, payments recorded, and WhatsApp messages sent will appear here."
          />
        </section>

        {/* Add Staff Modal */}
        <Modal
          open={staffModalOpen}
          title="Add Staff User"
          description="Passwords are hashed with scrypt before saving."
          onClose={() => setStaffModalOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="eco-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="staff-form"
                disabled={isSavingStaff}
                className="eco-btn-primary px-4 py-2 text-xs"
              >
                {isSavingStaff ? "Creating..." : "Create Staff Account"}
              </button>
            </>
          }
        >
          <form
            id="staff-form"
            onSubmit={(e) => void handleCreateStaff(e)}
            className="space-y-4"
          >
            {staffFormError && <ErrorBanner message={staffFormError} />}
            <FormField id="staff-name" label="Full Name" required>
              <input
                id="staff-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <FormField id="staff-email" label="Work Email" required>
              <input
                id="staff-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <FormField
              id="staff-pass"
              label="Temporary Password (min 8 chars)"
              required
            >
              <input
                id="staff-pass"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <FormField id="staff-role" label="Role" required>
              <select
                id="staff-role"
                value={newRole}
                onChange={(e) =>
                  setNewRole(
                    e.target.value as
                      | "admin"
                      | "finance"
                      | "operations"
                      | "supervisor"
                      | "support"
                      | "fleet_manager"
                  )
                }
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              >
                <option value="operations">Operations</option>
                <option value="finance">Finance</option>
                <option value="supervisor">Supervisor</option>
                <option value="support">Customer Support</option>
                <option value="fleet_manager">Fleet Manager</option>
                <option value="admin">Administrator</option>
              </select>
            </FormField>
          </form>
        </Modal>
      </main>
    </RoleNavBar>
  );
}
