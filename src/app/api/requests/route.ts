import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  createRequest,
  listRequests,
  updateRequest,
} from "@/repositories/enterpriseRepository";
import { recordAuditSafe } from "@/services/auditService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
    "support",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const status = request.nextUrl.searchParams.get("status") || undefined;
    const requests = await listRequests(auth.session.companyId, status);
    return NextResponse.json({ requests }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load requests" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
    "support",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const item = await createRequest(auth.session.companyId, {
      customer_id: body.customer_id ? String(body.customer_id) : null,
      customer_name: String(body.customer_name || ""),
      area_id: body.area_id ? String(body.area_id) : null,
      address: String(body.address || ""),
      category: body.category ? String(body.category) : "extra_pickup",
      priority: body.priority ? String(body.priority) : "normal",
      requested_date: String(
        body.requested_date || new Date().toISOString().slice(0, 10)
      ),
      notes: body.notes ? String(body.notes) : undefined,
    });
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "request.created",
      entityType: "customer_request",
      entityId: (item as { id?: string }).id ?? null,
      metadata: { category: body.category ? String(body.category) : "extra_pickup" },
    });
    return NextResponse.json({ request: item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create request" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "operations",
    "supervisor",
    "support",
  ]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id || "");
    const { id: _ignored, ...patch } = body;
    void _ignored;
    const item = await updateRequest(auth.session.companyId, id, patch);
    await recordAuditSafe({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      action: "request.updated",
      entityType: "customer_request",
      entityId: id || ((item as { id?: string }).id ?? null),
      metadata: { changed: Object.keys(patch || {}) },
    });
    return NextResponse.json({ request: item }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update request" },
      { status: 400 }
    );
  }
}
