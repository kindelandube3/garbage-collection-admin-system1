import { NextResponse } from "next/server";
import {
  checkCustomerLoginRateLimit,
  clearCustomerLoginRateLimit,
  getClientIp,
} from "@/lib/auth/customerLoginRateLimit";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  CUSTOMER_SESSION_DURATION_SECONDS,
  signCustomerSessionToken,
} from "@/lib/auth/customerSession";
import { normalizeCustomerNumber } from "@/lib/auth/portalTokens";
import { authenticateCustomerPortal } from "@/services/customerPortalService";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { customerNumber?: string; password?: string };
    const customerNumber = normalizeCustomerNumber(body.customerNumber || "");
    const password = typeof body.password === "string" ? body.password : "";
    const ip = getClientIp(request);

    if (!customerNumber || !password) {
      return NextResponse.json({ error: "Customer number and password are required." }, { status: 400 });
    }

    const rateLimit = checkCustomerLoginRateLimit({ ip, customerNumber });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
      );
    }

    const account = await authenticateCustomerPortal({ customerNumber, password });
    if (!account) {
      return NextResponse.json({ error: "Invalid customer number or password." }, { status: 401 });
    }

    clearCustomerLoginRateLimit({ ip, customerNumber });

    const token = await signCustomerSessionToken({
      accountId: account.accountId,
      customerId: account.customerId,
      companyId: account.companyId,
      customerNumber: account.customerNumber,
      fullName: account.fullName,
      mustChangePassword: account.mustChangePassword,
    });

    const response = NextResponse.json({
      ok: true,
      mustChangePassword: account.mustChangePassword,
      customer: {
        customerNumber: account.customerNumber,
        fullName: account.fullName,
      },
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
    const message = error instanceof Error ? error.message : "Login failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
