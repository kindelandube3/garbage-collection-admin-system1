import { getSupabaseServerClient } from "@/lib/supabaseServer";

export interface CustomerRecord {
  id: string;
  company_id: string;
  area_id: string;
  plan_id: string;
  full_name: string;
  billing_name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  auth_provider?: string | null;
  service_status?: string | null;
  whatsapp_number: string;
  address: string;
  is_active: boolean;
  whatsapp_opt_out: boolean;
  customer_number?: string | null;
  created_at: string;
  updated_at: string;
  area_name?: string;
  area_collection_day?: string;
  plan_name?: string;
  plan_monthly_rate?: number;
}

export interface ListCustomersParams {
  companyId: string;
  search?: string;
  areaId?: string;
  status?: "all" | "active" | "inactive";
  page?: number;
  pageSize?: number;
}

export async function listCustomers(params: ListCustomersParams): Promise<{
  items: CustomerRecord[];
  total: number;
}> {
  const supabase = getSupabaseServerClient();
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 15));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("customers")
    .select(
      "id, company_id, area_id, plan_id, full_name, billing_name, email, avatar_url, auth_provider, service_status, whatsapp_number, address, is_active, whatsapp_opt_out, customer_number, created_at, updated_at, areas(name, collection_day), plans(name, monthly_rate)",
      { count: "exact" }
    )
    .eq("company_id", params.companyId)
    .order("full_name", { ascending: true });

  if (params.areaId && params.areaId !== "all") {
    query = query.eq("area_id", params.areaId);
  }
  if (params.status === "active") {
    query = query.eq("is_active", true);
  } else if (params.status === "inactive") {
    query = query.eq("is_active", false);
  }
  if (params.search && params.search.trim()) {
    const term = params.search.trim().replace(/[%_]/g, "");
    query = query.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%,customer_number.ilike.%${term}%,whatsapp_number.ilike.%${term}%,address.ilike.%${term}%`
    );
  }

  const { data, error, count } = await query.range(from, to);

  if (error) {
    throw new Error(`Failed to list customers: ${error.message}`);
  }

  const items: CustomerRecord[] = (data || []).map((row) => {
    const area = row.areas as unknown as {
      name?: string;
      collection_day?: string;
    } | null;
    const plan = row.plans as unknown as {
      name?: string;
      monthly_rate?: number | string;
    } | null;
    return {
      id: row.id as string,
      company_id: row.company_id as string,
      area_id: row.area_id as string,
      plan_id: row.plan_id as string,
      full_name: row.full_name as string,
      billing_name: (row.billing_name as string | null) ?? null,
      email: (row.email as string | null) ?? null,
      avatar_url: (row.avatar_url as string | null) ?? null,
      auth_provider: (row.auth_provider as string | null) ?? null,
      service_status: (row.service_status as string | null) ?? null,
      whatsapp_number: (row.whatsapp_number as string) || "",
      address: (row.address as string) || "",
      is_active: Boolean(row.is_active),
      whatsapp_opt_out: Boolean(row.whatsapp_opt_out),
      customer_number: (row.customer_number as string | null) ?? null,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
      area_name: area?.name || "",
      area_collection_day: area?.collection_day || "",
      plan_name: plan?.name || "",
      plan_monthly_rate:
        plan?.monthly_rate !== undefined ? Number(plan.monthly_rate) : 0,
    };
  });

  return { items, total: count || 0 };
}

export async function findCustomerById(
  companyId: string,
  customerId: string
): Promise<CustomerRecord | null> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select(
      "id, company_id, area_id, plan_id, full_name, whatsapp_number, address, is_active, whatsapp_opt_out, created_at, updated_at, areas(name, collection_day), plans(name, monthly_rate)"
    )
    .eq("company_id", companyId)
    .eq("id", customerId)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch customer: ${error.message}`);
  if (!data) return null;

  const area = data.areas as unknown as {
    name?: string;
    collection_day?: string;
  } | null;
  const plan = data.plans as unknown as {
    name?: string;
    monthly_rate?: number | string;
  } | null;

  return {
    id: data.id as string,
    company_id: data.company_id as string,
    area_id: data.area_id as string,
    plan_id: data.plan_id as string,
    full_name: data.full_name as string,
    whatsapp_number: data.whatsapp_number as string,
    address: data.address as string,
    is_active: Boolean(data.is_active),
    whatsapp_opt_out: Boolean(data.whatsapp_opt_out),
    created_at: data.created_at as string,
    updated_at: data.updated_at as string,
    area_name: area?.name || "",
    area_collection_day: area?.collection_day || "",
    plan_name: plan?.name || "",
    plan_monthly_rate:
      plan?.monthly_rate !== undefined ? Number(plan.monthly_rate) : 0,
  };
}

export async function createCustomer(
  companyId: string,
  input: {
    full_name: string;
    whatsapp_number: string;
    address: string;
    area_id: string;
    plan_id: string;
    is_active?: boolean;
    whatsapp_opt_out?: boolean;
  }
): Promise<CustomerRecord> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({
      company_id: companyId,
      full_name: input.full_name.trim(),
      whatsapp_number: input.whatsapp_number.trim(),
      address: input.address.trim(),
      area_id: input.area_id,
      plan_id: input.plan_id,
      is_active: input.is_active ?? true,
      whatsapp_opt_out: input.whatsapp_opt_out ?? false,
    })
    .select(
      "id, company_id, area_id, plan_id, full_name, whatsapp_number, address, is_active, whatsapp_opt_out, created_at, updated_at"
    )
    .single();

  if (error) throw new Error(`Failed to create customer: ${error.message}`);
  return data as CustomerRecord;
}

export async function updateCustomer(
  companyId: string,
  customerId: string,
  input: {
    full_name?: string;
    whatsapp_number?: string;
    address?: string;
    area_id?: string;
    plan_id?: string;
    is_active?: boolean;
    whatsapp_opt_out?: boolean;
  }
): Promise<CustomerRecord> {
  const supabase = getSupabaseServerClient();
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.full_name !== undefined) patch.full_name = input.full_name.trim();
  if (input.whatsapp_number !== undefined) {
    patch.whatsapp_number = input.whatsapp_number.trim();
  }
  if (input.address !== undefined) patch.address = input.address.trim();
  if (input.area_id !== undefined) patch.area_id = input.area_id;
  if (input.plan_id !== undefined) patch.plan_id = input.plan_id;
  if (input.is_active !== undefined) patch.is_active = input.is_active;
  if (input.whatsapp_opt_out !== undefined) {
    patch.whatsapp_opt_out = input.whatsapp_opt_out;
  }

  const { data, error } = await supabase
    .from("customers")
    .update(patch)
    .eq("company_id", companyId)
    .eq("id", customerId)
    .select(
      "id, company_id, area_id, plan_id, full_name, whatsapp_number, address, is_active, whatsapp_opt_out, created_at, updated_at"
    )
    .single();

  if (error) throw new Error(`Failed to update customer: ${error.message}`);
  return data as CustomerRecord;
}

export async function bulkInsertCustomers(
  companyId: string,
  rows: Array<{
    full_name: string;
    whatsapp_number: string;
    address: string;
    area_id: string;
    plan_id: string;
  }>
): Promise<number> {
  if (rows.length === 0) return 0;
  const supabase = getSupabaseServerClient();
  const payload = rows.map((r) => ({
    company_id: companyId,
    full_name: r.full_name,
    whatsapp_number: r.whatsapp_number,
    address: r.address,
    area_id: r.area_id,
    plan_id: r.plan_id,
    is_active: true,
    whatsapp_opt_out: false,
  }));

  const { error } = await supabase.from("customers").insert(payload);
  if (error) throw new Error(`Failed to import customers: ${error.message}`);
  return payload.length;
}

export async function listActiveCustomersForBilling(companyId: string): Promise<
  Array<{
    id: string;
    full_name: string;
    whatsapp_number: string;
    whatsapp_opt_out: boolean;
    area_id: string;
    monthly_rate: number;
  }>
> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select(
      "id, full_name, whatsapp_number, whatsapp_opt_out, area_id, plans(monthly_rate)"
    )
    .eq("company_id", companyId)
    .eq("is_active", true);

  if (error) {
    throw new Error(`Failed to load active customers: ${error.message}`);
  }

  return (data || []).map((row) => {
    const plan = row.plans as unknown as {
      monthly_rate?: number | string;
    } | null;
    return {
      id: row.id as string,
      full_name: row.full_name as string,
      whatsapp_number: row.whatsapp_number as string,
      whatsapp_opt_out: Boolean(row.whatsapp_opt_out),
      area_id: row.area_id as string,
      monthly_rate: Number(plan?.monthly_rate ?? 0),
    };
  });
}

export async function listCompanyIdsByWhatsappNumber(
  whatsappNumber: string
): Promise<string[]> {
  const supabase = getSupabaseServerClient();
  const cleaned = whatsappNumber.trim();
  if (!cleaned) return [];

  const { data, error } = await supabase
    .from("customers")
    .select("company_id")
    .eq("whatsapp_number", cleaned);

  if (error) {
    throw new Error(`Failed to look up customer companies: ${error.message}`);
  }

  const ids = new Set<string>();
  for (const row of data || []) {
    const companyId = row.company_id as string | null;
    if (companyId) ids.add(companyId);
  }
  return [...ids];
}

export async function setCustomerOptOutByNumber(
  companyId: string,
  whatsappNumber: string,
  optOut: boolean
): Promise<number> {
  const supabase = getSupabaseServerClient();
  const cleaned = whatsappNumber.trim();
  if (!cleaned) return 0;

  const { data, error } = await supabase
    .from("customers")
    .update({
      whatsapp_opt_out: optOut,
      updated_at: new Date().toISOString(),
    })
    .eq("company_id", companyId)
    .eq("whatsapp_number", cleaned)
    .select("id");

  if (error) {
    throw new Error(`Failed to update opt-out flag: ${error.message}`);
  }
  return (data || []).length;
}
