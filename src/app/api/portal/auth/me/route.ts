import { NextRequest, NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";

export async function GET(request: NextRequest) {
  const auth = await requireCustomerSession(request, { allowPasswordChangeRequired: true });
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({
    customer: {
      accountId: auth.session.accountId,
      customerId: auth.session.customerId,
      companyId: auth.session.companyId,
      customerNumber: auth.session.customerNumber,
      fullName: auth.session.fullName,
      mustChangePassword: Boolean(auth.session.mustChangePassword),
    },
  });
}
