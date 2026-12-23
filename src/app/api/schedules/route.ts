import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  createSchedule,
  generateAssignmentsForDate,
  listSchedules,
  updateSchedule,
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
    const schedules = await listSchedules(auth.session.companyId);
    return NextResponse.json({ schedules }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load schedules" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (body.action === "generate") {
      const targetDate = String(
        body.targetDate || new Date().toISOString().slice(0, 10)
      );
      const res = await generateAssignmentsForDate(
        auth.session.companyId,
        auth.session.userId,
        targetDate
      );
      await recordAuditSafe({
        companyId: auth.session.companyId,
        actorUserId: auth.session.userId,
        action: "schedule.assignments_generated",
        entityType: "schedule_assignment",
        entityId: null,
        metadata: { targetDate },
      });
      return NextResponse.json(res, { status: 201 });
    }
    const schedule = await createSchedule(
      auth.session.companyId,
      auth.session.userId,
      {
        title: String(body.title || ""),
        area_id: String(body.area_id || ""),
        vehicle_id: body.vehicle_id ? String(body.vehicle_id) : null,
        driver_id: body.driver_id ? String(body.driver_id) : null,
        collection_day: String(body.collection_day || "Monday"),
        recurrence: body.recurrence ? String(body.recurrence) : "weekly",
        start_time: body.start_time ? String(body.start_time) : "07:00",
        estimated_duration_mins: Number(body.estimated_duration_mins || 180),
      }
    );
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "schedule.created",
      entityType: "schedule",
      entityId: (schedule as { id?: string }).id ?? null,
      metadata: { collection_day: String(body.collection_day || "Monday"), recurrence: body.recurrence ? String(body.recurrence) : "weekly" },
    });
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save schedule" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id || "");
    const { id: _ignored, ...patch } = body;
    void _ignored;
    const schedule = await updateSchedule(auth.session.companyId, id, patch);
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "schedule.updated",
      entityType: "schedule",
      entityId: id || ((schedule as { id?: string }).id ?? null),
      metadata: { changed: Object.keys(patch || {}) },
    });
    return NextResponse.json({ schedule }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update schedule" },
      { status: 400 }
    );
  }
}
