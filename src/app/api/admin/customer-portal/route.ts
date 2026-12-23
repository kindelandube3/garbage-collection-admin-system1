import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import {
  createPortalInvitation,
  listCustomerPortalAccounts,
} from "@/services/customerPortalService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const accounts = await listCustomerPortalAccounts(auth.session.companyId);
    return NextResponse.json({ accounts }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load portal accounts";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as {
      customerId?: string;
      purpose?: "activation" | "password_reset";
      customerNumberPrefix?: string;
    };
    if (!body.customerId) throw new ValidationError("customerId is required.");
    const purpose = body.purpose === "password_reset" ? "password_reset" : "activation";
    const result = await createPortalInvitation({
      companyId: auth.session.companyId,
      customerId: body.customerId,
      actorUserId: auth.session.userId,
      purpose,
      customerNumberPrefix: body.customerNumberPrefix,
    });
    const origin = request.nextUrl.origin;
    const path = purpose === "activation"
      ? `/portal/activate?token=${encodeURIComponent(result.token)}`
      : `/portal/reset?token=${encodeURIComponent(result.token)}`;
    return NextResponse.json({
      ok: true,
      account: result.account,
      purpose,
      link: `${origin}${path}`,
      expiresAt: result.expiresAt,
      delivery: "manual_link", // no SMS/email provider configured
      message: "Secure link generated. Share it with the customer through your approved channel.",
    }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to create portal account";
    return NextResponse.json({ error: message }, { status });
  }
}
