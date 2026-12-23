import { NextRequest, NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";
import { getSupabaseServerClient } from "@/lib/supabaseServer";

export async function GET(request: NextRequest) {
  const auth = await requireCustomerSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase.from("customer_notifications").select("*").eq("company_id", auth.session.companyId).eq("customer_id", auth.session.customerId).order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ notifications: data || [] });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireCustomerSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = (await request.json().catch(() => ({}))) as { id?: string; all?: boolean };
  const supabase = getSupabaseServerClient();
  let query = supabase.from("customer_notifications").update({ is_read: true }).eq("company_id", auth.session.companyId).eq("customer_id", auth.session.customerId);
  if (body.id) query = query.eq("id", body.id);
  else query = query.eq("is_read", false);
  const { error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
