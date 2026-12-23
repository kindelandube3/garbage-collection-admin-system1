import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { normalizeCustomerNumber, isValidCustomerNumber, generateSecureToken, hashToken } from "@/lib/auth/portalTokens";
import { getClientIp } from "@/lib/auth/customerLoginRateLimit";
import { createPortalToken, invalidatePortalTokens, updatePortalAccount } from "@/repositories/customerPortalRepository";
import { normalizeWhatsappNumber } from "@/lib/billingMath";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
type Bucket = { count: number; resetAt: number };
function getStore() {
  const g = globalThis as typeof globalThis & { __gcForgot?: Map<string, Bucket> };
  if (!g.__gcForgot) g.__gcForgot = new Map();
  return g.__gcForgot;
}
function allow(ip: string) {
  const now = Date.now();
  const store = getStore();
  const b = store.get(ip);
  if (!b || b.resetAt <= now) { store.set(ip, { count: 1, resetAt: now + WINDOW_MS }); return true; }
  if (b.count >= MAX_ATTEMPTS) return false;
  b.count += 1; return true;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    if (!allow(ip)) {
      return NextResponse.json({ ok: true, message: "If the account exists, a reset request was recorded. Please contact your service provider for assistance." }, { status: 200 });
    }

    const body = (await request.json()) as { customerNumber?: string; phone?: string };
    const customerNumber = normalizeCustomerNumber(body.customerNumber || "");
    const phone = (body.phone || "").trim();
    // Always return generic response to avoid account enumeration.
    const generic = { ok: true, message: "If the account exists, a reset request was recorded. Contact your service provider or use the reset link provided by your administrator." };

    if (!isValidCustomerNumber(customerNumber) || !phone) {
      return NextResponse.json(generic, { status: 200 });
    }

    const supabase = getSupabaseServerClient();
    const { data } = await supabase
      .from("customer_portal_accounts")
      .select("id, company_id, customer_id, customer_number, is_active, customers(whatsapp_number)")
      .eq("customer_number", customerNumber)
      .maybeSingle();

    if (!data || !data.is_active) return NextResponse.json(generic, { status: 200 });
    const customer = data.customers as unknown as { whatsapp_number?: string } | null;
    const storedPhone = normalizeWhatsappNumber(customer?.whatsapp_number || "");
    const providedPhone = normalizeWhatsappNumber(phone);
    if (!storedPhone || !providedPhone || storedPhone !== providedPhone) {
      return NextResponse.json(generic, { status: 200 });
    }

    // Create a reset token (admin can regenerate/share link; no external provider configured here)
    const token = generateSecureToken(32);
    await invalidatePortalTokens(String(data.id), "password_reset");
    await createPortalToken({
      company_id: String(data.company_id),
      customer_id: String(data.customer_id),
      account_id: String(data.id),
      purpose: "password_reset",
      token_hash: hashToken(token),
      expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
      created_by_user_id: null,
    });
    await updatePortalAccount(String(data.id), { invitation_sent_at: new Date().toISOString() });
    // Do NOT return token. No provider configured. Admin can generate/share reset link from dashboard.
    return NextResponse.json(generic, { status: 200 });
  } catch {
    return NextResponse.json({ ok: true, message: "If the account exists, a reset request was recorded. Please contact your service provider for assistance." }, { status: 200 });
  }
}
