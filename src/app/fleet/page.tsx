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

interface VehicleRow {
  id: string;
  registration_number: string;
  vehicle_name: string;
  vehicle_type: string;
  capacity_kg: number;
  mileage_km: number;
  status: string;
  area_name: string;
  next_service_date: string | null;
}

interface MaintenanceRow {
  id: string;
  record_type: string;
  description: string;
  cost: number;
  performed_at: string;
}

export default function FleetPage() {
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [regNo, setRegNo] = useState("");
  const [vehName, setVehName] = useState("");
  const [vehType, setVehType] = useState("Compactor Truck");
  const [capacityKg, setCapacityKg] = useState("6000");
  const [isSaving, setIsSaving] = useState(false);

  const [maintVehicle, setMaintVehicle] = useState<VehicleRow | null>(null);
  const [maintType, setMaintType] = useState("service");
  const [maintDesc, setMaintDesc] = useState("");
  const [maintCost, setMaintCost] = useState("0");
  const [setUnderMaint, setSetUnderMaint] = useState(false);

  const loadFleet = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/fleet", { cache: "no-store" });
      const data = (await res.json()) as {
        vehicles?: VehicleRow[];
        maintenance?: MaintenanceRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to load fleet");
      setVehicles(data.vehicles || []);
      setMaintenance(data.maintenance || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load fleet");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFleet();
  }, [loadFleet]);

  async function handleAddVehicle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/fleet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registration_number: regNo,
          vehicle_name: vehName,
          vehicle_type: vehType,
          capacity_kg: Number(capacityKg),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to add vehicle");
      setAddOpen(false);
      setRegNo("");
      setVehName("");
      await loadFleet();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save vehicle");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogMaintenance(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!maintVehicle) return;
    setIsSaving(true);
    try {
      await fetch("/api/fleet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "maintenance",
          vehicle_id: maintVehicle.id,
          record_type: maintType,
          description: maintDesc,
          cost: Number(maintCost),
          set_under_maintenance: setUnderMaint,
        }),
      });
      setMaintVehicle(null);
      setMaintDesc("");
      await loadFleet();
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStatusChange(id: string, status: string) {
    await fetch(`/api/fleet/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadFleet();
  }

  const columns: DataTableColumn<VehicleRow>[] = [
    {
      key: "reg",
      header: "Vehicle",
      render: (v) => (
        <div>
          <p className="font-mono-numeric font-semibold">{v.registration_number}</p>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            {v.vehicle_name} · {v.vehicle_type}
          </p>
        </div>
      ),
    },
    {
      key: "cap",
      header: "Capacity",
      align: "right",
      render: (v) => (
        <span className="font-mono-numeric">{v.capacity_kg.toLocaleString()} kg</span>
      ),
    },
    {
      key: "service",
      header: "Next Service",
      render: (v) => (
        <span className="font-mono-numeric text-xs" style={{ color: "var(--color-text-muted)" }}>
          {v.next_service_date || "Not set"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (v) => (
        <select
          aria-label={`Status for ${v.registration_number}`}
          value={v.status}
          onChange={(e) => void handleStatusChange(v.id, e.target.value)}
          className="eco-input px-2.5 py-1 text-xs"
        >
          <option value="available">Available</option>
          <option value="assigned">Assigned</option>
          <option value="on_route">On Route</option>
          <option value="under_maintenance">Under Maintenance</option>
          <option value="out_of_service">Out of Service</option>
        </select>
      ),
    },
    {
      key: "actions",
      header: "Maintenance",
      align: "right",
      render: (v) => (
        <button
          type="button"
          onClick={() => {
            setMaintVehicle(v);
            setMaintType("service");
            setMaintDesc("");
            setMaintCost("0");
            setSetUnderMaint(false);
          }}
          className="eco-btn-secondary px-3 py-1 text-xs"
        >
          Log Service / Fuel
        </button>
      ),
    },
  ];

  const maintCols: DataTableColumn<MaintenanceRow>[] = [
    { key: "date", header: "Date", render: (m) => <span className="font-mono-numeric text-xs">{m.performed_at}</span> },
    { key: "type", header: "Type", render: (m) => <StatusBadge label={m.record_type} tone="info" /> },
    { key: "desc", header: "Description", render: (m) => <span className="text-xs sm:text-sm">{m.description}</span> },
    { key: "cost", header: "Cost", align: "right", render: (m) => <span className="font-mono-numeric font-semibold">{formatCurrency(m.cost)}</span> },
  ];

  return (
    <RoleNavBar>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Fleet Management"
          title="Garbage"
          titleAccent="Trucks"
          description="Track fleet availability, capacity, service dates, fuel logs, and maintenance status."
          actions={
            <button type="button" onClick={() => setAddOpen(true)} className="eco-btn-primary px-4 py-2.5 text-sm">
              + Add Vehicle
            </button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Total Fleet" value={String(vehicles.length)} badgeTone="info" />
          <StatCard label="Available" value={String(vehicles.filter((v) => v.status === "available").length)} badgeTone="success" />
          <StatCard label="Under Maintenance" value={String(vehicles.filter((v) => v.status === "under_maintenance").length)} badgeTone="warning" />
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void loadFleet()} />}

        <DataTable columns={columns} rows={vehicles} rowKey={(v) => v.id} isLoading={isLoading} emptyTitle="No vehicles registered" emptyDescription="Register your garbage collection trucks to assign them to schedules." />

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Recent Service & Fuel History</h2>
          <DataTable columns={maintCols} rows={maintenance} rowKey={(m) => m.id} isLoading={isLoading} emptyTitle="No maintenance records yet" emptyDescription="Service, repair, and fuel logs will appear here." />
        </section>

        <Modal open={addOpen} title="Add Garbage Truck" onClose={() => setAddOpen(false)} footer={<><button type="button" onClick={() => setAddOpen(false)} className="eco-btn-secondary px-4 py-2 text-xs">Cancel</button><button type="submit" form="veh-form" disabled={isSaving} className="eco-btn-primary px-4 py-2 text-xs">Save Vehicle</button></>}>
          <form id="veh-form" onSubmit={(e) => void handleAddVehicle(e)} className="space-y-4">
            <FormField id="v-reg" label="Registration Number" required>
              <input id="v-reg" type="text" required value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="e.g. BAZ 4821" className="eco-input font-mono-numeric w-full px-3 py-2.5 text-sm" />
            </FormField>
            <FormField id="v-name" label="Vehicle Name" required>
              <input id="v-name" type="text" required value={vehName} onChange={(e) => setVehName(e.target.value)} placeholder="e.g. EcoCompactor 01" className="eco-input w-full px-3 py-2.5 text-sm" />
            </FormField>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="v-type" label="Vehicle Type">
                <input id="v-type" type="text" value={vehType} onChange={(e) => setVehType(e.target.value)} className="eco-input w-full px-3 py-2.5 text-sm" />
              </FormField>
              <FormField id="v-cap" label="Capacity (kg)" required>
                <input id="v-cap" type="number" min="500" required value={capacityKg} onChange={(e) => setCapacityKg(e.target.value)} className="eco-input font-mono-numeric w-full px-3 py-2.5 text-sm" />
              </FormField>
            </div>
          </form>
        </Modal>

        <Modal open={Boolean(maintVehicle)} title={`Log Maintenance · ${maintVehicle?.registration_number || ""}`} onClose={() => setMaintVehicle(null)} footer={<><button type="button" onClick={() => setMaintVehicle(null)} className="eco-btn-secondary px-4 py-2 text-xs">Cancel</button><button type="submit" form="maint-form" disabled={isSaving} className="eco-btn-primary px-4 py-2 text-xs">Save Record</button></>}>
          <form id="maint-form" onSubmit={(e) => void handleLogMaintenance(e)} className="space-y-4">
            <FormField id="m-type" label="Record Type">
              <select id="m-type" value={maintType} onChange={(e) => setMaintType(e.target.value)} className="eco-input w-full px-3 py-2.5 text-sm">
                <option value="service">Routine Service</option>
                <option value="repair">Repair</option>
                <option value="fuel">Fuel Fill-up</option>
                <option value="inspection">Safety Inspection</option>
              </select>
            </FormField>
            <FormField id="m-desc" label="Description" required>
              <textarea id="m-desc" rows={3} required value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} className="eco-input w-full p-3 text-sm" />
            </FormField>
            <FormField id="m-cost" label="Cost (ZMW)">
              <input id="m-cost" type="number" min="0" step="0.01" value={maintCost} onChange={(e) => setMaintCost(e.target.value)} className="eco-input font-mono-numeric w-full px-3 py-2.5 text-sm" />
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={setUnderMaint} onChange={(e) => setSetUnderMaint(e.target.checked)} className="h-4 w-4 accent-[#1769AA]" />
              <span>Mark truck as Under Maintenance (prevents dispatch)</span>
            </label>
          </form>
        </Modal>
      </main>
    </RoleNavBar>
  );
}
