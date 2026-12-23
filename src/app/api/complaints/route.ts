import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  createComplaint,
  listComplaints,
  updateComplaint,
} from "@/repositories/enterpriseRepository";
import { recordAuditSafe } from "@/services/auditService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "support",
    "operations",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const status = request.nextUrl.searchParams.get("status") || undefined;
    const complaints = await listComplaints(auth.session.companyId, status);
    return NextResponse.json({ complaints }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load complaints" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "support",
    "operations",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const complaint = await createComplaint(auth.session.companyId, {
      customer_id: body.customer_id ? String(body.customer_id) : null,
      customer_name: String(body.customer_name || ""),
      category: body.category ? String(body.category) : "missed_collection",
      priority: body.priority ? String(body.priority) : "normal",
      description: String(body.description || ""),
      assigned_user_id: body.assigned_user_id
        ? String(body.assigned_user_id)
        : null,
    });
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "complaint.created",
      entityType: "complaint",
      entityId: (complaint as { id?: string }).id ?? null,
      metadata: { category: body.category ?? "missed_collection", priority: body.priority ?? "normal" },
    });
    return NextResponse.json({ complaint }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to log complaint" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "support",
    "operations",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id || "");
    const { id: _ignored, ...patch } = body;
    void _ignored;
    const complaint = await updateComplaint(auth.session.companyId, id, patch);
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "complaint.updated",
      entityType: "complaint",
      entityId: id || ((complaint as { id?: string }).id ?? null),
      metadata: { changed: Object.keys(patch || {}) },
    });
    return NextResponse.json({ complaint }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update complaint" },
      { status: 400 }
    );
  }
}
