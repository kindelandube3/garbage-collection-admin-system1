import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { importCustomersCsv } from "@/services/customerService";

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "operations"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as { csvText?: string };
    const result = await importCustomersCsv(
      auth.session.companyId,
      body.csvText || "",
      auth.session.userId
    );
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message =
      error instanceof Error ? error.message : "Failed to import CSV";
    return NextResponse.json({ error: message }, { status });
  }
}
