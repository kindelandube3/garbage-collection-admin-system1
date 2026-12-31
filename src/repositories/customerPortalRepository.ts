import { getSupabaseServerClient } from "@/lib/supabaseServer";

export interface CustomerPortalAccountRecord {
  id: string;
  company_id: string;
  customer_id: string;
  customer_number: string;
  is_active: boolean;
  is_activated: boolean;
  must_change_password: boolean;
  activated_at: string | null;
  last_login_at: string | null;
  invitation_sent_at: string | null;
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  customer_phone?: string;
  customer_address?: string;
}

function mapAccount(row: Record<string, unknown>): CustomerPortalAccountRecord {
  const customer = row.customers as { full_name?: string; whatsapp_number?: string; address?: string } | null;
  return {
    id: String(row.id),
    company_id: String(row.company_id),
    customer_id: String(row.customer_id),
    customer_number: String(row.customer_number),
    // password_hash is intentionally never mapped out of the repository layer.
    is_active: Boolean(row.is_active),
    is_activated: Boolean(row.is_activated),
    must_change_password: Boolean(row.must_change_password),
    activated_at: (row.activated_at as string | null) ?? null,
    last_login_at: (row.last_login_at as string | null) ?? null,
    invitation_sent_at: (row.invitation_sent_at as string | null) ?? null,
    created_by_user_id: (row.created_by_user_id as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    customer_name: customer?.full_name || "",
    customer_phone: customer?.whatsapp_number || "",
    customer_address: customer?.address || "",
  };
}

export async function getNextCustomerNumberSequence(companyId: string, prefix = "INVC"): Promise<number> {
  const supabase = getSupabaseServerClient();
  // Look at both customers.customer_number and portal accounts for the prefix.
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("customer_number")
    .eq("company_id", companyId)
    .ilike("customer_number", `${prefix}-%`)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Failed to read customer numbers: ${error.message}`);

  let max = 0;
  for (const row of data || []) {
    const value = String((row as { customer_number?: string }).customer_number || "");
    const m = value.match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }

  // Also check customers table in case numbers were assigned without portal accounts later.
  const { data: custData } = await supabase
    .from("customers")
    .select("customer_number")
    .eq("company_id", companyId)
    .ilike("customer_number", `${prefix}-%`)
    .limit(1000);
  for (const row of custData || []) {
    const value = String((row as { customer_number?: string }).customer_number || "");
    const m = value.match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }

  return max + 1;
}

export async function findPortalAccountByCustomerId(companyId: string, customerId: string) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("company_id", companyId)
    .eq("customer_id", customerId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load portal account: ${error.message}`);
  return data ? mapAccount(data as Record<string, unknown>) : null;
}

export async function findPortalAccountByNumber(companyId: string, customerNumber: string) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("company_id", companyId)
    .eq("customer_number", customerNumber)
    .maybeSingle();
  if (error) throw new Error(`Failed to load portal account: ${error.message}`);
  return data ? mapAccount(data as Record<string, unknown>) : null;
}

export async function findPortalAccountById(accountId: string) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("id", accountId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load portal account: ${error.message}`);
  return data ? mapAccount(data as Record<string, unknown>) : null;
}

export async function listPortalAccounts(companyId: string) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Failed to list portal accounts: ${error.message}`);
  return (data || []).map((row) => mapAccount(row as Record<string, unknown>));
}

export async function createPortalAccount(input: {
  company_id: string;
  customer_id: string;
  customer_number: string;
  created_by_user_id?: string | null;
}) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .insert({
      company_id: input.company_id,
      customer_id: input.customer_id,
      customer_number: input.customer_number,
      created_by_user_id: input.created_by_user_id ?? null,
      is_active: true,
      is_activated: false,
    })
    .select("*, customers(full_name, whatsapp_number, address)")
    .single();
  if (error) throw new Error(`Failed to create portal account: ${error.message}`);
  return mapAccount(data as Record<string, unknown>);
}

export async function setCustomerNumberOnCustomer(companyId: string, customerId: string, customerNumber: string) {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase
    .from("customers")
    .update({ customer_number: customerNumber, updated_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("id", customerId);
  if (error) throw new Error(`Failed to save customer number: ${error.message}`);
}

export async function updatePortalAccount(accountId: string, patch: Record<string, unknown>) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", accountId)
    .select("*, customers(full_name, whatsapp_number, address)")
    .single();
  if (error) throw new Error(`Failed to update portal account: ${error.message}`);
  return mapAccount(data as Record<string, unknown>);
}

export async function createPortalToken(input: {
  company_id: string;
  customer_id: string;
  account_id: string;
  purpose: "activation" | "password_reset";
  token_hash: string;
  expires_at: string;
  created_by_user_id?: string | null;
}) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_tokens")
    .insert({
      company_id: input.company_id,
      customer_id: input.customer_id,
      account_id: input.account_id,
      purpose: input.purpose,
      token_hash: input.token_hash,
      expires_at: input.expires_at,
      created_by_user_id: input.created_by_user_id ?? null,
    })
    .select("id, account_id, purpose, expires_at, used_at")
    .single();
  if (error) throw new Error(`Failed to create portal token: ${error.message}`);
  return data;
}

export async function findValidPortalToken(tokenHash: string, purpose: "activation" | "password_reset") {
  const supabase = getSupabaseServerClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("customer_portal_tokens")
    .select("id, company_id, customer_id, account_id, purpose, expires_at, used_at")
    .eq("token_hash", tokenHash)
    .eq("purpose", purpose)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Failed to validate token: ${error.message}`);
  return data as { id: string; company_id: string; customer_id: string; account_id: string; purpose: string; expires_at: string; used_at: string | null } | null;
}

export async function markPortalTokenUsed(tokenId: string) {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase
    .from("customer_portal_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("id", tokenId)
    .is("used_at", null);
  if (error) throw new Error(`Failed to mark token used: ${error.message}`);
}

export async function invalidatePortalTokens(accountId: string, purpose: "activation" | "password_reset") {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase
    .from("customer_portal_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("account_id", accountId)
    .eq("purpose", purpose)
    .is("used_at", null);
  if (error) throw new Error(`Failed to invalidate tokens: ${error.message}`);
}
