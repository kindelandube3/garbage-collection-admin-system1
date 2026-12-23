import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  createDisposalRecord,
  listDisposalData,
} from "@/repositories/enterpriseRepository";
import { recordAuditSafe } from "@/services/auditService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
    "fleet_manager",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const data = await listDisposalData(auth.session.companyId);
    return NextResponse.json(data, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load disposal" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
    "fleet_manager",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const record = await createDisposalRecord(
      auth.session.companyId,
      auth.session.userId,
      {
        assignment_id: body.assignment_id ? String(body.assignment_id) : null,
        facility_id: String(body.facility_id || ""),
        waste_category_id: String(body.waste_category_id || ""),
        vehicle_id: body.vehicle_id ? String(body.vehicle_id) : null,
        driver_id: body.driver_id ? String(body.driver_id) : null,
        quantity_kg: Number(body.quantity_kg || 0),
        disposal_method: body.disposal_method
          ? String(body.disposal_method)
          : "landfill",
        notes: body.notes ? String(body.notes) : undefined,
      }
    );
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "disposal.created",
      entityType: "disposal_record",
      entityId: (record as { id?: string }).id ?? null,
      metadata: { quantity_kg: Number(body.quantity_kg || 0) },
    });
    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save disposal" },
      { status: 400 }
    );
  }
}
