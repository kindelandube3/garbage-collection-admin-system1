import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  createVehicle,
  listVehicles,
  logVehicleMaintenance,
} from "@/repositories/enterpriseRepository";
import { recordAuditSafe } from "@/services/auditService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "fleet_manager",
    "operations",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const data = await listVehicles(auth.session.companyId);
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load fleet" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "fleet_manager"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (body.action === "maintenance") {
      const record = await logVehicleMaintenance(
        auth.session.companyId,
        auth.session.userId,
        {
          vehicle_id: String(body.vehicle_id || ""),
          record_type: String(body.record_type || "service"),
          description: String(body.description || ""),
          cost: Number(body.cost || 0),
          fuel_litres: body.fuel_litres ? Number(body.fuel_litres) : null,
          mileage_km: body.mileage_km ? Number(body.mileage_km) : null,
          next_due_date: body.next_due_date ? String(body.next_due_date) : null,
          set_under_maintenance: Boolean(body.set_under_maintenance),
        }
      );
      await recordAuditSafe({
        companyId: auth.session.companyId,
        actorUserId: auth.session.userId,
        action: "fleet.maintenance_logged",
        entityType: "vehicle",
        entityId: String(body.vehicle_id || "") || null,
        metadata: { record_type: String(body.record_type || "service") },
      });
      return NextResponse.json({ maintenance: record }, { status: 201 });
    }
    const vehicle = await createVehicle(auth.session.companyId, {
      registration_number: String(body.registration_number || ""),
      vehicle_name: String(body.vehicle_name || ""),
      vehicle_type: body.vehicle_type ? String(body.vehicle_type) : undefined,
      manufacturer: body.manufacturer ? String(body.manufacturer) : undefined,
      model: body.model ? String(body.model) : undefined,
      capacity_kg: Number(body.capacity_kg || 5000),
      status: body.status ? String(body.status) : "available",
      assigned_area_id: body.assigned_area_id
        ? String(body.assigned_area_id)
        : null,
      next_service_date: body.next_service_date
        ? String(body.next_service_date)
        : null,
      insurance_expiry: body.insurance_expiry
        ? String(body.insurance_expiry)
        : null,
    });
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "vehicle.created",
      entityType: "vehicle",
      entityId: (vehicle as { id?: string }).id ?? null,
      metadata: { registration_number: String(body.registration_number || "") },
    });
    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save vehicle" },
      { status: 400 }
    );
  }
}
