import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { addCustomer, getCustomersPage } from "@/services/customerService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const statusParam = sp.get("status") || "all";
    const status =
      statusParam === "active" || statusParam === "inactive"
        ? statusParam
        : "all";

    const result = await getCustomersPage({
      companyId: auth.session.companyId,
      search: sp.get("search") || undefined,
      areaId: sp.get("areaId") || undefined,
      status,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 15),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load customers";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "operations"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      full_name?: string;
      whatsapp_number?: string;
      address?: string;
      area_id?: string;
      plan_id?: string;
    };
    const customer = await addCustomer(auth.session.companyId, body, auth.session.userId);
    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message =
      error instanceof Error ? error.message : "Failed to create customer";
    return NextResponse.json({ error: message }, { status });
  }
}
