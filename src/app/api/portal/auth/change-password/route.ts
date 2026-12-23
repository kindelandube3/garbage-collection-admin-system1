import { NextRequest, NextResponse } from "next/server";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  CUSTOMER_SESSION_DURATION_SECONDS,
  signCustomerSessionToken,
} from "@/lib/auth/customerSession";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";
import { ValidationError } from "@/services/areaService";
import { changePortalPassword } from "@/services/customerPortalService";

export async function POST(request: NextRequest) {
  const auth = await requireCustomerSession(request, { allowPasswordChangeRequired: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    };

    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (!currentPassword || !newPassword || !confirmPassword) {
      throw new ValidationError("Current password, new password, and confirmation are required.");
    }
    if (newPassword !== confirmPassword) {
      throw new ValidationError("New password and confirmation do not match.");
    }

    const result = await changePortalPassword({
      accountId: auth.session.accountId,
      companyId: auth.session.companyId,
      customerId: auth.session.customerId,
      currentPassword,
      newPassword,
    });

    // Re-issue signed HTTP-only cookie with mustChangePassword cleared
    const token = await signCustomerSessionToken({
      accountId: auth.session.accountId,
      customerId: auth.session.customerId,
      companyId: auth.session.companyId,
      customerNumber: result.account.customer_number,
      fullName: auth.session.fullName,
      mustChangePassword: false,
    });

    const response = NextResponse.json({
      ok: true,
      message: "Password updated successfully. Redirecting to your portal...",
    });
    response.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: CUSTOMER_SESSION_DURATION_SECONDS,
    });
    return response;
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to update password";
    return NextResponse.json({ error: message }, { status });
  }
}
