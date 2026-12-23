import { getSupabaseServerClient } from "@/lib/supabaseServer";

export type BillStatus = "unpaid" | "part_paid" | "paid";

export interface BillRecord {
  id: string;
  company_id: string;
  customer_id: string;
  billing_month: string;
  amount_due: number;
  amount_paid: number;
  balance: number;
  due_date: string;
  status: BillStatus;
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  customer_whatsapp?: string;
  customer_opt_out?: boolean;
  area_id?: string;
  area_name?: string;
  is_overdue?: boolean;
}

function mapBillRow(row: Record<string, unknown>, todayIso: string): BillRecord {
  const customer = row.customers as unknown as {
    full_name?: string;
    whatsapp_number?: string;
    whatsapp_opt_out?: boolean;
    area_id?: string;
    areas?: { name?: string } | null;
  } | null;
  const amountDue = Number(row.amount_due);
  const amountPaid = Number(row.amount_paid);
  const balance = Number(Math.max(0, amountDue - amountPaid).toFixed(2));
  const status = row.status as BillStatus;
  const dueDate = row.due_date as string;

  return {
    id: row.id as string,
    company_id: row.company_id as string,
    customer_id: row.customer_id as string,
    billing_month: row.billing_month as string,
    amount_due: amountDue,
    amount_paid: amountPaid,
    balance,
    due_date: dueDate,
    status,
    created_by_user_id: (row.created_by_user_id as string | null) ?? null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    customer_name: customer?.full_name || "",
    customer_whatsapp: customer?.whatsapp_number || "",
    customer_opt_out: Boolean(customer?.whatsapp_opt_out),
    area_id: customer?.area_id || "",
    area_name: customer?.areas?.name || "",
    is_overdue: status !== "paid" && dueDate < todayIso,
  };
}

export async function listBills(params: {
  companyId: string;
  billingMonth?: string;
  status?: string;
  areaId?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: BillRecord[]; total: number }> {
  const supabase = getSupabaseServerClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(200, Math.max(1, params.pageSize || 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("bills")
    .select(
      "id, company_id, customer_id, billing_month, amount_due, amount_paid, due_date, status, created_by_user_id, created_at, updated_at, customers(full_name, whatsapp_number, whatsapp_opt_out, area_id, areas(name))",
      { count: "exact" }
    )
    .eq("company_id", params.companyId)
    .order("billing_month", { ascending: false })
    .order("created_at", { ascending: false });

  if (params.billingMonth && params.billingMonth !== "all") {
    query = query.eq("billing_month", params.billingMonth);
  }

  if (params.areaId && params.areaId !== "all") {
    const { data: areaCustomers, error: areaError } = await supabase
      .from("customers")
      .select("id")
      .eq("company_id", params.companyId)
      .eq("area_id", params.areaId);

    if (areaError) {
      throw new Error(`Failed to resolve area customers: ${areaError.message}`);
    }

    const customerIds = (areaCustomers || []).map((row) => row.id as string);
    if (customerIds.length === 0) {
      return { items: [], total: 0 };
    }
    query = query.in("customer_id", customerIds);
  }

  if (params.status === "overdue") {
    query = query.neq("status", "paid").lt("due_date", todayIso);
  } else if (params.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }

  const { data, error, count } = await query.range(from, to);
  if (error) throw new Error(`Failed to list bills: ${error.message}`);

  const items = (data || []).map((row) =>
    mapBillRow(row as unknown as Record<string, unknown>, todayIso)
  );

  return { items, total: count || 0 };
}

export async function findBillById(
  companyId: string,
  billId: string
): Promise<BillRecord | null> {
  const supabase = getSupabaseServerClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("bills")
    .select(
      "id, company_id, customer_id, billing_month, amount_due, amount_paid, due_date, status, created_by_user_id, created_at, updated_at, customers(full_name, whatsapp_number, whatsapp_opt_out, area_id, areas(name))"
    )
    .eq("company_id", companyId)
    .eq("id", billId)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch bill: ${error.message}`);
  if (!data) return null;
  return mapBillRow(data as unknown as Record<string, unknown>, todayIso);
}

export async function listExistingCustomerIdsForMonth(
  companyId: string,
  billingMonth: string
): Promise<Set<string>> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("bills")
    .select("customer_id")
    .eq("company_id", companyId)
    .eq("billing_month", billingMonth);

  if (error) {
    throw new Error(`Failed to check existing bills: ${error.message}`);
  }
  return new Set((data || []).map((r) => r.customer_id as string));
}

export async function insertBills(
  rows: Array<{
    company_id: string;
    customer_id: string;
    billing_month: string;
    amount_due: number;
    due_date: string;
    created_by_user_id: string;
  }>
): Promise<number> {
  if (rows.length === 0) return 0;
  const supabase = getSupabaseServerClient();
  const { error } = await supabase.from("bills").insert(
    rows.map((r) => ({
      ...r,
      amount_paid: 0,
      status: "unpaid",
    }))
  );
  if (error) throw new Error(`Failed to create bills: ${error.message}`);
  return rows.length;
}

export async function updateBillPaymentState(
  companyId: string,
  billId: string,
  amountPaid: number,
  status: BillStatus
): Promise<BillRecord> {
  const supabase = getSupabaseServerClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("bills")
    .update({
      amount_paid: Number(amountPaid.toFixed(2)),
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("company_id", companyId)
    .eq("id", billId)
    .select(
      "id, company_id, customer_id, billing_month, amount_due, amount_paid, due_date, status, created_by_user_id, created_at, updated_at, customers(full_name, whatsapp_number, whatsapp_opt_out, area_id, areas(name))"
    )
    .single();

  if (error) throw new Error(`Failed to update bill status: ${error.message}`);
  return mapBillRow(data as unknown as Record<string, unknown>, todayIso);
}

export async function listDueSoonBills(
  companyId: string,
  fromDateIso: string,
  toDateIso: string
): Promise<BillRecord[]> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("bills")
    .select(
      "id, company_id, customer_id, billing_month, amount_due, amount_paid, due_date, status, created_by_user_id, created_at, updated_at, customers(full_name, whatsapp_number, whatsapp_opt_out, area_id, areas(name))"
    )
    .eq("company_id", companyId)
    .neq("status", "paid")
    .gte("due_date", fromDateIso)
    .lte("due_date", toDateIso)
    .order("due_date", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch due-soon bills: ${error.message}`);
  }
  return (data || []).map((row) =>
    mapBillRow(row as unknown as Record<string, unknown>, fromDateIso)
  );
}

export async function listCustomerBills(
  companyId: string,
  customerId: string
): Promise<BillRecord[]> {
  const supabase = getSupabaseServerClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("bills")
    .select(
      "id, company_id, customer_id, billing_month, amount_due, amount_paid, due_date, status, created_by_user_id, created_at, updated_at"
    )
    .eq("company_id", companyId)
    .eq("customer_id", customerId)
    .order("billing_month", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch customer bills: ${error.message}`);
  }
  return (data || []).map((row) =>
    mapBillRow(row as unknown as Record<string, unknown>, todayIso)
  );
}
