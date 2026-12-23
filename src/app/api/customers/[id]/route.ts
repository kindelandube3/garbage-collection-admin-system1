import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { findCustomerById } from "@/repositories/customerRepository";
import { ValidationError } from "@/services/areaService";
import { editCustomer } from "@/services/customerService";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const customer = await findCustomerById(auth.session.companyId, id);
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    return NextResponse.json({ customer }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load customer";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, ["admin", "operations"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      full_name?: string;
      whatsapp_number?: string;
      address?: string;
      area_id?: string;
      plan_id?: string;
      is_active?: boolean;
      whatsapp_opt_out?: boolean;
    };
    const customer = await editCustomer(auth.session.companyId, id, body, auth.session.userId);
    return NextResponse.json({ customer }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message =
      error instanceof Error ? error.message : "Failed to update customer";
    return NextResponse.json({ error: message }, { status });
  }
}
