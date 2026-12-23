import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  createDriver,
  listDrivers,
  updateDriver,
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
    const drivers = await listDrivers(auth.session.companyId);
    return NextResponse.json({ drivers }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load drivers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "fleet_manager",
    "operations",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const driver = await createDriver(auth.session.companyId, {
      employee_number: String(body.employee_number || ""),
      full_name: String(body.full_name || ""),
      role_type: body.role_type ? String(body.role_type) : "driver",
      phone: String(body.phone || ""),
      email: body.email ? String(body.email) : undefined,
      licence_number: body.licence_number
        ? String(body.licence_number)
        : undefined,
      licence_expiry: body.licence_expiry ? String(body.licence_expiry) : null,
      assigned_vehicle_id: body.assigned_vehicle_id
        ? String(body.assigned_vehicle_id)
        : null,
      assigned_area_id: body.assigned_area_id
        ? String(body.assigned_area_id)
        : null,
      emergency_contact: body.emergency_contact
        ? String(body.emergency_contact)
        : undefined,
    });
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "driver.created",
      entityType: "driver",
      entityId: (driver as { id?: string }).id ?? null,
      metadata: { role_type: body.role_type ? String(body.role_type) : "driver" },
    });
    return NextResponse.json({ driver }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add driver" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "fleet_manager",
    "operations",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id || "");
    const { id: _ignored, ...patch } = body;
    void _ignored;
    const driver = await updateDriver(auth.session.companyId, id, patch);
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "driver.updated",
      entityType: "driver",
      entityId: id || ((driver as { id?: string }).id ?? null),
      metadata: { changed: Object.keys(patch || {}) },
    });
    return NextResponse.json({ driver }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update driver" },
      { status: 400 }
    );
  }
}
