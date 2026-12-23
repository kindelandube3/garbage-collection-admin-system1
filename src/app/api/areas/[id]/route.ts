import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError, editCompanyArea } from "@/services/areaService";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, ["admin", "operations"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      collection_day?: string;
    };
    const area = await editCompanyArea(auth.session.companyId, id, body, auth.session.userId);
    return NextResponse.json({ area }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to update area";
    return NextResponse.json({ error: message }, { status });
  }
}
