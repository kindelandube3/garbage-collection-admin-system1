import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import {
  ValidationError,
  addCompanyArea,
  getCompanyAreas,
} from "@/services/areaService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const areas = await getCompanyAreas(auth.session.companyId);
    return NextResponse.json({ areas }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load areas";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "operations"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      name?: string;
      collection_day?: string;
    };
    const area = await addCompanyArea(auth.session.companyId, body, auth.session.userId);
    return NextResponse.json({ area }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to create area";
    return NextResponse.json({ error: message }, { status });
  }
}
