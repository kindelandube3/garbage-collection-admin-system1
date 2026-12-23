import { NextRequest, NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { verifyPassword } from "@/lib/auth/password";
import { ValidationError } from "@/services/areaService";

export async function PATCH(request: NextRequest) {
  const auth = await requireCustomerSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { companyId, customerId, accountId } = auth.session;
  try {
    const body = (await request.json()) as { currentPassword?: string; whatsappNumber?: string; email?: string };
    const currentPassword = body.currentPassword || "";
    if (!currentPassword) throw new ValidationError("Current password is required to update contact details.");

    const supabase = getSupabaseServerClient();
    const { data: account } = await supabase.from("customer_portal_accounts").select("password_hash").eq("id", accountId).eq("company_id", companyId).maybeSingle();
    if (!account?.password_hash || !verifyPassword(currentPassword, account.password_hash)) {
      throw new ValidationError("Current password is incorrect.");
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.whatsappNumber !== undefined) {
      const phone = String(body.whatsappNumber).trim();
      if (phone.length < 8) throw new ValidationError("Please enter a valid phone number.");
      patch.whatsapp_number = phone;
    }
    if (body.email !== undefined) {
      const email = String(body.email).trim().toLowerCase();
      if (email && !email.includes("@")) throw new ValidationError("Please enter a valid email address.");
      patch.email = email || null;
    }

    const { data, error } = await supabase.from("customers").update(patch).eq("company_id", companyId).eq("id", customerId).select("id, full_name, whatsapp_number, email, address").single();
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true, customer: data }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to update profile";
    return NextResponse.json({ error: message }, { status });
  }
}
