import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { setPortalAccountActive, getPortalAccountForCustomer } from "@/services/customerPortalService";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ customerId: string }> }
) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { customerId } = await context.params;
    const account = await getPortalAccountForCustomer(auth.session.companyId, customerId);
    return NextResponse.json({ account }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load portal account";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ customerId: string }> }
) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { customerId } = await context.params;
    const body = (await request.json()) as { isActive?: boolean };
    if (typeof body.isActive !== "boolean") throw new ValidationError("isActive boolean is required.");
    const account = await setPortalAccountActive({
      companyId: auth.session.companyId,
      customerId,
      actorUserId: auth.session.userId,
      isActive: body.isActive,
    });
    return NextResponse.json({ account }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to update portal account";
    return NextResponse.json({ error: message }, { status });
  }
}
