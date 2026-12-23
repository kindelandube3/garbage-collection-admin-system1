"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { RoleNavBar } from "@/components/RoleNavBar";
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
import { formatCurrency } from "@/lib/format";

interface PlanRow {
  id: string;
  name: string;
  monthly_rate: number;
  is_active: boolean;
  customer_count: number;
}

export default function PlansPage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [name, setName] = useState("");
  const [monthlyRate, setMonthlyRate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadPlans = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/plans", { cache: "no-store" });
      const data = (await res.json()) as { plans?: PlanRow[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to load plans");
      setPlans(data.plans || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load plans");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  function openCreateModal() {
    setEditingPlan(null);
    setName("");
    setMonthlyRate("");
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(plan: PlanRow) {
    setEditingPlan(plan);
    setName(plan.name);
    setMonthlyRate(String(plan.monthly_rate));
    setIsActive(plan.is_active);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSaving(true);
    try {
      const url = editingPlan ? `/api/plans/${editingPlan.id}` : "/api/plans";
      const method = editingPlan ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          monthly_rate: Number(monthlyRate),
          is_active: isActive,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to save plan");
      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save plan");
    } finally {
      setIsSaving(false);
    }
  }

  const columns: DataTableColumn<PlanRow>[] = [
    {
      key: "name",
      header: "Plan Name",
      render: (row) => <span className="font-semibold">{row.name}</span>,
    },
    {
      key: "rate",
      header: "Monthly Rate",
      align: "right",
      render: (row) => (
        <span className="font-mono-numeric font-semibold">
          {formatCurrency(row.monthly_rate)}
        </span>
      ),
    },
    {
      key: "customers",
      header: "Active Subscribers",
      align: "right",
      render: (row) => (
        <span className="font-mono-numeric">{row.customer_count}</span>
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
        <button
          type="button"
          onClick={() => openEditModal(row)}
          className="eco-btn-secondary px-3 py-1.5 text-xs"
        >
          Edit Rate
        </button>
      ),
    },
  ];

  const activePlans = plans.filter((p) => p.is_active).length;

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Finance & Billing"
          title="Plans &"
          titleAccent="Rates"
          description="Configure household and commercial service tiers that monthly bill runs read from."
          actions={
            <button
              type="button"
              onClick={openCreateModal}
              className="eco-btn-primary px-4 py-2.5 text-sm"
            >
              + Add Plan
            </button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Configured Plans"
            value={String(plans.length)}
            badgeLabel={`${activePlans} active`}
            badgeTone="success"
          />
          <StatCard
            label="Lowest Monthly Rate"
            value={
              plans.length > 0
                ? formatCurrency(Math.min(...plans.map((p) => p.monthly_rate)))
                : formatCurrency(0)
            }
            badgeLabel="Standard tier"
            badgeTone="info"
          />
          <StatCard
            label="Highest Monthly Rate"
            value={
              plans.length > 0
                ? formatCurrency(Math.max(...plans.map((p) => p.monthly_rate)))
                : formatCurrency(0)
            }
            badgeLabel="Commercial tier"
            badgeTone="warning"
          />
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void loadPlans()} />}

        <DataTable
          columns={columns}
          rows={plans}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          emptyTitle="No billing plans configured"
          emptyDescription="Create Household and Business plans so monthly billing knows what to charge."
        />

        <Modal
          open={modalOpen}
          title={editingPlan ? "Edit Billing Plan" : "Add Billing Plan"}
          description="Monthly bill runs automatically read each customer's assigned plan rate."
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
                form="plan-form"
                disabled={isSaving}
                className="eco-btn-primary px-4 py-2 text-xs"
              >
                {isSaving ? "Saving..." : editingPlan ? "Save Changes" : "Create Plan"}
              </button>
            </>
          }
        >
          <form
            id="plan-form"
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4"
          >
            {formError && <ErrorBanner message={formError} />}
            <FormField id="plan-name" label="Plan Name" required>
              <input
                id="plan-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Commercial Plus"
                className="eco-input w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>

            <FormField
              id="plan-rate"
              label="Monthly Rate (ZMW)"
              required
              helperText="Exact decimal amount charged each billing month."
            >
              <input
                id="plan-rate"
                name="monthly_rate"
                type="number"
                step="0.01"
                min="0"
                required
                value={monthlyRate}
                onChange={(e) => setMonthlyRate(e.target.value)}
                placeholder="150.00"
                className="eco-input font-mono-numeric w-full px-3.5 py-2.5 text-sm"
              />
            </FormField>

            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#171D26]"
              />
              <span>Plan is active for new customer assignments</span>
            </label>
          </form>
        </Modal>
      </main>
    </RoleNavBar>
  );
}
