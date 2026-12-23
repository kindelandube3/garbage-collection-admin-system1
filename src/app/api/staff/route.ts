import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { addStaffAccount } from "@/services/adminService";
import { ValidationError } from "@/services/areaService";

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      full_name?: string;
      email?: string;
      password?: string;
      role?: string;
    };
    const staff = await addStaffAccount(auth.session.companyId, body, auth.session.userId);
    return NextResponse.json({ staff }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message =
      error instanceof Error ? error.message : "Failed to create staff user";
    return NextResponse.json({ error: message }, { status });
  }
}
