import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  type CustomerSessionPayload,
  verifyCustomerSessionToken,
} from "./customerSession";

export type CustomerSessionResult =
  | { session: CustomerSessionPayload; errorResponse?: never }
  | { session?: never; errorResponse: NextResponse };

export async function requireCustomerSession(
  request: NextRequest
): Promise<CustomerSessionResult> {
  const token = request.cookies.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
  const session = await verifyCustomerSessionToken(token);
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: "Please sign in to your customer portal." },
        { status: 401 }
      ),
    };
  }

  // Enforce deactivation / ownership against DB (server-side).
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("id, company_id, customer_id, customer_number, is_active, is_activated, customers(full_name)")
    .eq("id", session.accountId)
    .eq("company_id", session.companyId)
    .eq("customer_id", session.customerId)
    .maybeSingle();

  if (error || !data) {
    return {
      errorResponse: NextResponse.json(
        { error: "Portal account not found. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  if (!data.is_active) {
    return {
      errorResponse: NextResponse.json(
        { error: "This portal account has been deactivated. Contact your service provider." },
        { status: 403 }
      ),
    };
  }

  // Keep session identity aligned with DB (in case number/name changed).
  const customer = data.customers as unknown as { full_name?: string } | null;
  return {
    session: {
      ...session,
      customerNumber: String(data.customer_number),
      fullName: customer?.full_name || session.fullName,
    },
  };
}
