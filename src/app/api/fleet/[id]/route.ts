import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { updateVehicle } from "@/repositories/enterpriseRepository";
import { recordAuditSafe } from "@/services/auditService";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, ["admin", "fleet_manager"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const vehicle = await updateVehicle(auth.session.companyId, id, body);
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "vehicle.updated",
      entityType: "vehicle",
      entityId: id,
      metadata: { changed: Object.keys(body || {}) },
    });
    return NextResponse.json({ vehicle }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update vehicle" },
      { status: 400 }
    );
  }
}
