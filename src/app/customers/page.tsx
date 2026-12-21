"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
import {
  DataTable,
  type DataTableColumn,
  ErrorBanner,
  FormField,
  Modal,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { formatCurrency } from "@/lib/format";

interface CustomerRow {
  id: string;
  full_name: string;
  whatsapp_number: string;
  address: string;
  area_id: string;
  plan_id: string;
  area_name: string;
  plan_name: string;
  plan_monthly_rate: number;
  is_active: boolean;
  whatsapp_opt_out: boolean;
}

interface AreaOption {
  id: string;
  name: string;
}

interface PlanOption {
  id: string;
  name: string;
  monthly_rate: number;
}

interface BadCsvRow {
  rowNumber: number;
  raw: string;
  reason: string;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [search, setSearch] = useState("");
  const [areaId, setAreaId] = useState("all");
  const [status, setStatus] = useState("all");
  const [areas, setAreas] = useState<AreaOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [fullName, setFullName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [address, setAddress] = useState("");
  const [formAreaId, setFormAreaId] = useState("");
  const [formPlanId, setFormPlanId] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // CSV Import modal (Task B3)
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    "full_name,whatsapp_number,address,area,plan\nChanda Banda,+15550109901,12 Lusaka Rd,Northside Estates,Household"
  );
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    badRows: BadCsvRow[];
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const loadLookups = useCallback(async () => {
    const [areasRes, plansRes] = await Promise.all([
      fetch("/api/areas", { cache: "no-store" }),
      fetch("/api/plans", { cache: "no-store" }),
    ]);
    if (areasRes.ok) {
      const aData = (await areasRes.json()) as { areas?: AreaOption[] };
      setAreas(aData.areas || []);
    }
    if (plansRes.ok) {
      const pData = (await plansRes.json()) as { plans?: PlanOption[] };
      setPlans(pData.plans || []);
    }
  }, []);

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        areaId,
        status,
      });
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/customers?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        items?: CustomerRow[];
        total?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to load customers");
      setCustomers(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load customers");
    } finally {
      setIsLoading(false);
    }
  }, [page, areaId, status, search]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  function openCreateModal() {
    setEditing(null);
    setFullName("");
    setWhatsappNumber("");
    setAddress("");
    setFormAreaId(areas[0]?.id || "");
    setFormPlanId(plans[0]?.id || "");
    setFormActive(true);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: CustomerRow) {
    setEditing(row);
    setFullName(row.full_name);
    setWhatsappNumber(row.whatsapp_number);
    setAddress(row.address);
    setFormAreaId(row.area_id);
    setFormPlanId(row.plan_id);
    setFormActive(row.is_active);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSaving(true);
    try {
      const url = editing ? `/api/customers/${editing.id}` : "/api/customers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          whatsapp_number: whatsappNumber,
          address,
          area_id: formAreaId,
          plan_id: formPlanId,
          is_active: formActive,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to save customer");
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save customer"
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleActive(row: CustomerRow) {
    try {
      const res = await fetch(`/api/customers/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !row.is_active }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        throw new Error(d.error || "Update failed");
      }
      await loadCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function handleCsvImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImportError(null);
    setImportResult(null);
    setIsImporting(true);
    try {
      const res = await fetch("/api/customers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const data = (await res.json()) as {
        importedCount?: number;
        badRows?: BadCsvRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "CSV import failed");
      setImportResult({
        importedCount: data.importedCount || 0,
        badRows: data.badRows || [],
      });
      await loadCustomers();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "CSV import failed");
    } finally {
      setIsImporting(false);
    }
  }

  const columns: DataTableColumn<CustomerRow>[] = [
    {
      key: "name",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-semibold">{row.full_name}</p>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            {row.address}
          </p>
        </div>
      ),
    },
    {
      key: "whatsapp",
      header: "WhatsApp",
      render: (row) => (
        <div className="space-y-1">
          <p className="font-mono-numeric text-xs">{row.whatsapp_number}</p>
          {row.whatsapp_opt_out && (
            <StatusBadge label="Opted Out (STOP)" tone="danger" />
          )}
        </div>
      ),
    },
    {
      key: "area",
      header: "Area",
      render: (row) => (
        <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {row.area_name}
        </span>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (row) => (
        <div>
          <p className="text-xs font-medium">{row.plan_name}</p>
          <p
            className="font-mono-numeric text-[11px]"
            style={{ color: "var(--color-primary-soft)" }}
          >
            {formatCurrency(row.plan_monthly_rate)}/mo
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge
          label={row.is_active ? "Active" : "Inactive"}
          tone={row.is_active ? "success" : "neutral"}
          withDot
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Link
            href={`/customers/${row.id}/statement`}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            Statement
          </Link>
          <button
            type="button"
            onClick={() => openEditModal(row)}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => void handleToggleActive(row)}
            className="eco-btn-secondary px-2.5 py-1 text-xs"
          >
            {row.is_active ? "Deactivate" : "Reactivate"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Customer Management"
          title="Customer"
          titleAccent="Directory"
          description="Search, filter by area, add or edit households and businesses, import CSV lists, and open printable customer statements."
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  setImportResult(null);
                  setImportError(null);
                  setImportOpen(true);
                }}
                className="eco-btn-secondary px-4 py-2.5 text-sm"
              >
                Import CSV
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="eco-btn-primary px-4 py-2.5 text-sm"
              >
                + Add Customer
              </button>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Matching Customers"
            value={String(total)}
            badgeLabel="Live Supabase records"
            badgeTone="success"
          />
          <StatCard
            label="Service Areas"
            value={String(areas.length)}
            badgeLabel="Filterable routes"
            badgeTone="info"
          />
          <StatCard
            label="Billing Plans"
            value={String(plans.length)}
            badgeLabel="Household & Business"
            badgeTone="neutral"
          />
        </div>

        {/* Filters */}
        <section className="eco-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="customer-search" className="sr-only">
              Search customers
            </label>
            <input
              id="customer-search"
              name="search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, WhatsApp number, or address..."
              className="eco-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          <select
            aria-label="Filter by area"
            value={areaId}
            onChange={(e) => {
              setAreaId(e.target.value);
              setPage(1);
            }}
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
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="eco-input px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </section>

        {error && (
          <ErrorBanner message={error} onRetry={() => void loadCustomers()} />
        )}

        <DataTable
          columns={columns}
          rows={customers}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          emptyTitle="No matching customers"
          emptyDescription="Adjust your search or filters, or add a new customer."
        />

        <Pagination
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
        />

        {/* Add/Edit Customer Modal */}
        <Modal
          open={modalOpen}
          title={editing ? "Edit Customer" : "Add Customer"}
          description="Use synthetic test phone numbers (+1555010xxxx) during development."
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="eco-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="customer-form"
                disabled={isSaving}
                className="eco-btn-primary px-4 py-2 text-xs"
              >
                {isSaving ? "Saving..." : editing ? "Save Changes" : "Create Customer"}
              </button>
            </>
          }
        >
          <form
            id="customer-form"
            onSubmit={(e) => void handleSaveCustomer(e)}
            className="space-y-4"
          >
            {formError && <ErrorBanner message={formError} />}
            <FormField id="cust-name" label="Full Name / Business" required>
              <input
                id="cust-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <FormField
              id="cust-phone"
              label="WhatsApp Number"
              required
              helperText="Include country code, e.g. +15550109901"
            >
              <input
                id="cust-phone"
                type="text"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <FormField id="cust-address" label="Street Address" required>
              <input
                id="cust-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="cust-area" label="Area" required>
                <select
                  id="cust-area"
                  value={formAreaId}
                  onChange={(e) => setFormAreaId(e.target.value)}
                  className="eco-input w-full px-3 py-2.5 text-sm"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField id="cust-plan" label="Plan" required>
                <select
                  id="cust-plan"
                  value={formPlanId}
                  onChange={(e) => setFormPlanId(e.target.value)}
                  className="eco-input w-full px-3 py-2.5 text-sm"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(p.monthly_rate)})
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            {editing && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="h-4 w-4 accent-[#1769AA]"
                />
                <span>Active account (included in monthly bill runs)</span>
              </label>
            )}
          </form>
        </Modal>

        {/* CSV Import Modal (Task B3) */}
        <Modal
          open={importOpen}
          title="Import Customers from CSV"
          description="Validates WhatsApp numbers, areas, and plans and reports any invalid rows."
          onClose={() => setImportOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="eco-btn-secondary px-4 py-2 text-xs"
              >
                Close
              </button>
              <button
                type="submit"
                form="csv-import-form"
                disabled={isImporting}
                className="eco-btn-primary px-4 py-2 text-xs"
              >
                {isImporting ? "Validating & Importing..." : "Run Import"}
              </button>
            </>
          }
        >
          <form
            id="csv-import-form"
            onSubmit={(e) => void handleCsvImport(e)}
            className="space-y-4"
          >
            {importError && <ErrorBanner message={importError} />}
            <FormField
              id="csv-text"
              label="CSV Content"
              required
              helperText="Columns: full_name,whatsapp_number,address,area,plan"
            >
              <textarea
                id="csv-text"
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="eco-input font-mono-numeric w-full p-3 text-xs"
              />
            </FormField>

            {importResult && (
              <div
                className="space-y-2 rounded-xl border p-3.5 text-xs"
                style={{
                  backgroundColor: "var(--color-bg)",
                  borderColor: "var(--color-border)",
                }}
              >
                <p style={{ color: "var(--color-primary-soft)" }}>
                  Imported <strong>{importResult.importedCount}</strong> valid
                  customer(s).
                </p>
                {importResult.badRows.length > 0 && (
                  <div className="space-y-1">
                    <p style={{ color: "var(--color-danger-text)" }}>
                      Rejected {importResult.badRows.length} bad row(s):
                    </p>
                    <ul className="list-disc space-y-1 pl-4">
                      {importResult.badRows.map((bad) => (
                        <li key={bad.rowNumber}>
                          Row {bad.rowNumber}: {bad.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </form>
        </Modal>
      </main>
    </RoleNavBar>
  );
}
