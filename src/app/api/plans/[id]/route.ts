import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { editCompanyPlan } from "@/services/planService";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, ["admin", "finance"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      monthly_rate?: number | string;
      is_active?: boolean;
    };
    const plan = await editCompanyPlan(auth.session.companyId, id, body, auth.session.userId);
    return NextResponse.json({ plan }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to update plan";
    return NextResponse.json({ error: message }, { status });
  }
}
