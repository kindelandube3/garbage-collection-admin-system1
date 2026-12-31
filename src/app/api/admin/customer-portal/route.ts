import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import {
  createDirectPortalAccount,
  createPortalInvitation,
  generateTemporaryCredentials,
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
      mode?: "link" | "direct" | "generate";
      password?: string;
      customerNumberPrefix?: string;
    };
    if (!body.customerId) throw new ValidationError("customerId is required.");

    if (body.mode === "generate") {
      // Auto-generate unique yearly customer ID (INV-YYYY-NNNN) + CSPRNG temporary password.
      const result = await generateTemporaryCredentials({
        companyId: auth.session.companyId,
        customerId: body.customerId,
        actorUserId: auth.session.userId,
        customerNumberPrefix: body.customerNumberPrefix,
      });
      return NextResponse.json(
        {
          ok: true,
          mode: "generate",
          account: result.account,
          temporaryPassword: result.temporaryPassword,
          created: result.created,
          mustChangePassword: true,
          message: result.created
            ? `Customer portal account ${result.account.customer_number} created with a one-time temporary password.`
            : `Temporary credentials regenerated for ${result.account.customer_number}.`,
        },
        { status: result.created ? 201 : 200 }
      );
    }

    if (body.mode === "direct") {
      // Admin creates the account (if needed) and sets the initial/reset password immediately.
      const result = await createDirectPortalAccount({
        companyId: auth.session.companyId,
        customerId: body.customerId,
        actorUserId: auth.session.userId,
        password: typeof body.password === "string" ? body.password : "",
        customerNumberPrefix: body.customerNumberPrefix,
      });
      return NextResponse.json(
        {
          ok: true,
          mode: "direct",
          account: result.account,
          created: result.created,
          delivery: "direct_password",
          message: `Portal account ${result.account.customer_number} is ready. Share the customer number and the password you set with the customer through an approved channel.`,
        },
        { status: result.created ? 201 : 200 }
      );
    }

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
