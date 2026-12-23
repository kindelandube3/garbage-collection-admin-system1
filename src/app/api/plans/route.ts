import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { addCompanyPlan, getCompanyPlans } from "@/services/planService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const plans = await getCompanyPlans(auth.session.companyId);
    return NextResponse.json({ plans }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load plans";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "finance"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      name?: string;
      monthly_rate?: number | string;
      is_active?: boolean;
    };
    const plan = await addCompanyPlan(auth.session.companyId, body, auth.session.userId);
    return NextResponse.json({ plan }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to create plan";
    return NextResponse.json({ error: message }, { status });
  }
}
