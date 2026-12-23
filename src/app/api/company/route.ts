import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { editCompanyProfile } from "@/services/adminService";
import { ValidationError } from "@/services/areaService";

export async function PATCH(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      name?: string;
      currency?: string;
    };
    const company = await editCompanyProfile(
      auth.session.companyId,
      body,
      auth.session.userId
    );
    return NextResponse.json({ company }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message =
      error instanceof Error ? error.message : "Failed to update company";
    return NextResponse.json({ error: message }, { status });
  }
}
