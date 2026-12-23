import { NextRequest, NextResponse } from "next/server";
import { activateOrResetPortalAccount } from "@/services/customerPortalService";
import { ValidationError } from "@/services/areaService";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { token?: string; password?: string; purpose?: "activation" | "password_reset" };
    const purpose = body.purpose === "password_reset" ? "password_reset" : "activation";
    const result = await activateOrResetPortalAccount({
      token: body.token || "",
      password: body.password || "",
      purpose,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to activate account";
    return NextResponse.json({ error: message }, { status });
  }
}
