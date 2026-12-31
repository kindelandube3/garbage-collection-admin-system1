import { getSupabaseServerClient } from "@/lib/supabaseServer";

export interface WhatsappTestRecipientRecord {
  id: string;
  company_id: string;
  recipient_name: string;
  phone_number: string;
  customer_id: string | null;
  customer_number?: string | null;
  meta_authorized: boolean;
  verification_status: "pending" | "verified" | "unauthorized";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsappTestMessageRecord {
  id: string;
  company_id: string;
  recipient_id: string | null;
  customer_id: string | null;
  recipient_name: string;
  recipient_phone: string;
  customer_number: string | null;
  notification_type: string;
  template_name: string;
  message_body: string | null;
  mode: "testing" | "production";
  delivery_status: "submitted" | "sent" | "delivered" | "read" | "failed";
  whatsapp_message_id: string | null;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export async function listWhatsappTestRecipients(
  companyId: string
): Promise<WhatsappTestRecipientRecord[]> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("whatsapp_test_recipients")
    .select("*, customers(customer_number)")
    .eq("company_id", companyId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Failed to load WhatsApp test recipients: ${error.message}`);

  return (data || []).map((row) => {
    const cust = row.customers as { customer_number?: string | null } | null;
    return {
      id: String(row.id),
      company_id: String(row.company_id),
      recipient_name: String(row.recipient_name),
      phone_number: String(row.phone_number),
      customer_id: (row.customer_id as string | null) ?? null,
      customer_number: cust?.customer_number ?? null,
      meta_authorized: Boolean(row.meta_authorized),
      verification_status: row.verification_status as "pending" | "verified" | "unauthorized",
      notes: (row.notes as string | null) ?? null,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
  });
}

export async function findWhatsappTestRecipientById(
  companyId: string,
  recipientId: string
): Promise<WhatsappTestRecipientRecord | null> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("whatsapp_test_recipients")
    .select("*, customers(customer_number)")
    .eq("company_id", companyId)
    .eq("id", recipientId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load recipient: ${error.message}`);
  if (!data) return null;
  const cust = data.customers as { customer_number?: string | null } | null;
  return {
    id: String(data.id),
    company_id: String(data.company_id),
    recipient_name: String(data.recipient_name),
    phone_number: String(data.phone_number),
    customer_id: (data.customer_id as string | null) ?? null,
    customer_number: cust?.customer_number ?? null,
    meta_authorized: Boolean(data.meta_authorized),
    verification_status: data.verification_status as "pending" | "verified" | "unauthorized",
    notes: (data.notes as string | null) ?? null,
    created_at: String(data.created_at),
    updated_at: String(data.updated_at),
  };
}

export async function createWhatsappTestRecipient(input: {
  company_id: string;
  recipient_name: string;
  phone_number: string;
  customer_id?: string | null;
  meta_authorized?: boolean;
  verification_status?: "pending" | "verified" | "unauthorized";
  notes?: string | null;
  created_by_user_id?: string | null;
}) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("whatsapp_test_recipients")
    .insert({
      company_id: input.company_id,
      recipient_name: input.recipient_name,
      phone_number: input.phone_number,
      customer_id: input.customer_id ?? null,
      meta_authorized: Boolean(input.meta_authorized),
      verification_status: input.verification_status || "pending",
      notes: input.notes ?? null,
      created_by_user_id: input.created_by_user_id ?? null,
    })
    .select("*, customers(customer_number)")
    .single();
  if (error) throw new Error(`Failed to add test recipient: ${error.message}`);
  return data;
}

export async function updateWhatsappTestRecipient(
  companyId: string,
  recipientId: string,
  patch: Record<string, unknown>
) {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("whatsapp_test_recipients")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("id", recipientId)
    .select("*, customers(customer_number)")
    .single();
  if (error) throw new Error(`Failed to update test recipient: ${error.message}`);
  return data;
}

export async function deleteWhatsappTestRecipient(companyId: string, recipientId: string) {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase
    .from("whatsapp_test_recipients")
    .delete()
    .eq("company_id", companyId)
    .eq("id", recipientId);
  if (error) throw new Error(`Failed to remove test recipient: ${error.message}`);
}

export async function listWhatsappTestMessages(
  companyId: string,
  limit = 100
): Promise<WhatsappTestMessageRecord[]> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("whatsapp_test_messages")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load WhatsApp message history: ${error.message}`);
  return (data || []) as WhatsappTestMessageRecord[];
}

export async function insertWhatsappTestMessage(input: {
  company_id: string;
  recipient_id: string | null;
  customer_id: string | null;
  recipient_name: string;
  recipient_phone: string;
  customer_number: string | null;
  notification_type: string;
  template_name: string;
  message_body: string | null;
  mode: "testing" | "production";
  delivery_status: "submitted" | "sent" | "delivered" | "read" | "failed";
  whatsapp_message_id: string | null;
  error_code: string | null;
  error_message: string | null;
  sent_by_user_id: string | null;
}): Promise<WhatsappTestMessageRecord> {
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("whatsapp_test_messages")
    .insert(input)
    .select("*")
    .single();
  if (error) throw new Error(`Failed to log WhatsApp message: ${error.message}`);
  return data as WhatsappTestMessageRecord;
}

/**
 * Records a webhook event deduplication key. Returns false if the exact event was already processed.
 */
export async function recordWebhookEventOnce(input: {
  dedupeKey: string;
  whatsappMessageId: string;
  status: string;
  rawTimestamp: string;
}): Promise<boolean> {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase.from("whatsapp_webhook_events").insert({
    dedupe_key: input.dedupeKey,
    whatsapp_message_id: input.whatsappMessageId,
    status: input.status,
    raw_timestamp: input.rawTimestamp,
  });
  if (error) {
    // Unique constraint violation (23505) means duplicate event — safely ignore
    if (error.code === "23505") return false;
    return false;
  }
  return true;
}

export async function updateMessageDeliveryStatusByWamid(params: {
  whatsappMessageId: string;
  status: "sent" | "delivered" | "read" | "failed";
  errorCode?: string | null;
  errorMessage?: string | null;
}): Promise<void> {
  const supabase = getSupabaseServerClient();
  const patch: Record<string, unknown> = {
    delivery_status: params.status,
    updated_at: new Date().toISOString(),
  };
  if (params.errorCode) patch.error_code = params.errorCode;
  if (params.errorMessage) patch.error_message = params.errorMessage;

  await supabase
    .from("whatsapp_test_messages")
    .update(patch)
    .eq("whatsapp_message_id", params.whatsappMessageId);

  // Also update legacy messages table if provider_message_id matches
  await supabase
    .from("messages")
    .update({
      status: params.status,
      ...(params.errorMessage ? { error_message: params.errorMessage } : {}),
    })
    .eq("provider_message_id", params.whatsappMessageId);
}
