import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { listCustomers } from "@/repositories/customerRepository";

export interface WhatsAppConversation {
  id: string;
  company_id: string;
  customer_id: string | null;
  whatsapp_number: string;
  display_name: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
  last_message_preview?: string | null;
  last_direction?: string | null;
}

export interface WhatsAppMessage {
  id: string;
  conversation_id: string;
  company_id: string;
  direction: "inbound" | "outbound";
  message_type: string;
  text_body: string | null;
  media_url: string | null;
  media_type: string | null;
  whatsapp_message_id: string;
  status: string;
  provider_message_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Look up a company by WhatsApp phone number by matching against customer records.
 * Returns null if no customer has this number.
 */
async function resolveCompanyByWhatsappNumber(
  supabase: ReturnType<typeof getSupabaseServerClient>,
  whatsappNumber: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("customers")
    .select("company_id")
    .eq("whatsapp_number", whatsappNumber)
    .limit(1);

  if (error || !data || data.length === 0) return null;
  return data[0].company_id as string | null;
}

/**
 * Ensure a conversation exists for the given phone number and company.
 * If a customer record matches the phone number, link it.
 * Returns the conversation ID.
 */
export async function ensureConversation(params: {
  companyId: string | null;
  whatsappNumber: string;
  displayName?: string | null;
}): Promise<string> {
  const supabase = getSupabaseServerClient();
  const { companyId, whatsappNumber, displayName } = params;

  // Try to find an existing conversation for this company + number.
  let existing: { id: string } | null = null;
  if (companyId) {
    const { data } = await supabase
      .from("whatsapp_conversations")
      .select("id")
      .eq("company_id", companyId)
      .eq("whatsapp_number", whatsappNumber)
      .maybeSingle();
    existing = data as { id: string } | null;
  }

  if (existing) return existing.id;

  // Resolve company from customer phone number if not already known.
  let resolvedCompanyId = companyId;
  if (!resolvedCompanyId) {
    resolvedCompanyId = await resolveCompanyByWhatsappNumber(supabase, whatsappNumber);
  }

  // Try to link to a customer record.
  let customerId: string | null = null;
  if (resolvedCompanyId) {
    const { items: customers } = await listCustomers({
      companyId: resolvedCompanyId,
      status: "active",
      page: 1,
      pageSize: 100,
    });
    const match = (customers || []).find(
      (c) => c.whatsapp_number === whatsappNumber
    );
    customerId = match?.id ?? null;
  }

  const insertRow: Record<string, unknown> = {
    company_id: resolvedCompanyId,
    whatsapp_number: whatsappNumber,
    display_name: displayName ?? null,
    customer_id: customerId ?? null,
  };

  const { data, error } = await supabase
    .from("whatsapp_conversations")
    .insert(insertRow)
    .select("id")
    .single();

  if (error) {
    // Race condition: another request created it concurrently. Re-read.
    const { data: retry } = await supabase
      .from("whatsapp_conversations")
      .select("id")
      .eq("company_id", resolvedCompanyId)
      .eq("whatsapp_number", whatsappNumber)
      .maybeSingle();
    if (retry) return (retry as { id: string }).id;
    throw new Error(`Failed to create conversation: ${error.message}`);
  }

  return (data as { id: string }).id;
}

/**
 * Store an inbound WhatsApp message. Returns true if the message was a duplicate
 * (already stored) and was skipped, false if it was newly inserted.
 */
export async function storeInboundMessage(params: {
  companyId: string | null;
  whatsappMessageId: string;
  conversationId: string | null;
  direction: "inbound";
  messageType: string;
  textBody: string | null;
  mediaUrl: string | null;
  mediaType: string;
  timestamp: string;
  from: string;
  contactName: string | null;
}): Promise<boolean> {
  const supabase = getSupabaseServerClient();
  const {
    whatsappMessageId,
    from,
    timestamp,
    contactName,
  } = params;

  // Duplicate protection: check if this Meta message ID already exists for any company.
  // We scope by company when known; otherwise check globally.
  const existingQuery = supabase
    .from("whatsapp_messages")
    .select("id, company_id")
    .eq("whatsapp_message_id", whatsappMessageId);

  const { data: existing } = await existingQuery.maybeSingle();
  if (existing) return true; // Duplicate - skip.

  // Determine company ID.
  let companyId = params.companyId;
  if (!companyId && from) {
    companyId = await resolveCompanyByWhatsappNumber(supabase, from);
  }

  // Ensure a conversation exists.
  let conversationId = params.conversationId;
  if (!conversationId && companyId) {
    conversationId = await ensureConversation({
      companyId,
      whatsappNumber: from,
      displayName: contactName,
    });
  }

  const insertRow: Record<string, unknown> = {
    conversation_id: conversationId,
    company_id: companyId,
    direction: "inbound",
    message_type: params.messageType,
    text_body: params.textBody,
    media_url: params.mediaUrl,
    media_type: params.mediaType,
    whatsapp_message_id: whatsappMessageId,
    status: "delivered", // Inbound messages are considered delivered when received
    provider_message_id: whatsappMessageId,
    error_message: null,
  };

  const { error } = await supabase.from("whatsapp_messages").insert(insertRow);
  if (error) {
    // If unique constraint fired (race), treat as duplicate.
    if (error.code === "23505") return true;
    throw new Error(`Failed to store inbound message: ${error.message}`);
  }

  // Update conversation timestamp.
  if (conversationId) {
    await supabase
      .from("whatsapp_conversations")
      .update({
        last_message_at: timestamp,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId);
  }

  return false;
}

/**
 * Update the delivery/status of a message by its Meta message ID.
 */
export async function updateMessageStatus(
  metaMessageId: string,
  status: string
): Promise<void> {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase
    .from("whatsapp_messages")
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("whatsapp_message_id", metaMessageId);

  if (error) throw new Error(`Failed to update message status: ${error.message}`);
}

/**
 * List conversations for a company, most recent first.
 */
export async function listConversations(params: {
  companyId: string;
  limit?: number;
}): Promise<WhatsAppConversation[]> {
  const supabase = getSupabaseServerClient();
  const { companyId, limit = 50 } = params;

  // Fetch conversations with a count of messages and a preview of the last message.
  const { data, error } = await supabase
    .from("whatsapp_conversations")
    .select(
      `
      id, company_id, customer_id, whatsapp_number, display_name,
      last_message_at, created_at, updated_at,
      whatsapp_messages (
        id, direction, text_body, message_type, created_at
      )
    `
    )
    .eq("company_id", companyId)
    .order("last_message_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to list conversations: ${error.message}`);
  if (!data) return [];

  return (data as Array<{
    id: string;
    company_id: string;
    customer_id: string | null;
    whatsapp_number: string;
    display_name: string | null;
    last_message_at: string;
    created_at: string;
    updated_at: string;
    whatsapp_messages: Array<{
      id: string;
      direction: string;
      text_body: string | null;
      message_type: string;
      created_at: string;
    }> | null;
  }>).map((row) => {
    const messages = row.whatsapp_messages || [];
    const lastMsg = messages[0];
    return {
      id: row.id,
      company_id: row.company_id,
      customer_id: row.customer_id,
      whatsapp_number: row.whatsapp_number,
      display_name: row.display_name,
      last_message_at: row.last_message_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      message_count: messages.length,
      last_message_preview: lastMsg?.text_body ?? null,
      last_direction: lastMsg?.direction ?? null,
    };
  });
}

/**
 * List messages within a conversation, oldest first.
 */
export async function listConversationMessages(params: {
  conversationId: string;
  companyId: string;
  limit?: number;
}): Promise<WhatsAppMessage[]> {
  const supabase = getSupabaseServerClient();
  const { conversationId, companyId, limit = 100 } = params;

  // Verify the conversation belongs to the company.
  const { data: conv, error: convError } = await supabase
    .from("whatsapp_conversations")
    .select("id, company_id")
    .eq("id", conversationId)
    .eq("company_id", companyId)
    .maybeSingle();

  if (convError) throw new Error(`Failed to verify conversation: ${convError.message}`);
  if (!conv) throw new Error("Conversation not found or not accessible.");

  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select(
      "id, conversation_id, company_id, direction, message_type, text_body, media_url, media_type, whatsapp_message_id, status, provider_message_id, error_message, created_at, updated_at"
    )
    .eq("conversation_id", conversationId)
    .eq("company_id", companyId)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(`Failed to list conversation messages: ${error.message}`);
  if (!data) return [];

  return (data as Array<{
    id: string;
    conversation_id: string;
    company_id: string;
    direction: string;
    message_type: string;
    text_body: string | null;
    media_url: string | null;
    media_type: string | null;
    whatsapp_message_id: string;
    status: string;
    provider_message_id: string | null;
    error_message: string | null;
    created_at: string;
    updated_at: string;
  }>).map((row) => ({
    id: row.id,
    conversation_id: row.conversation_id,
    company_id: row.company_id,
    direction: row.direction as "inbound" | "outbound",
    message_type: row.message_type,
    text_body: row.text_body,
    media_url: row.media_url,
    media_type: row.media_type,
    whatsapp_message_id: row.whatsapp_message_id,
    status: row.status,
    provider_message_id: row.provider_message_id,
    error_message: row.error_message,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));
}

/**
 * Store an outbound message record after a successful send.
 */
export async function storeOutboundMessage(params: {
  companyId: string;
  conversationId: string;
  to: string;
  body: string;
  providerMessageId: string | null;
  messageType?: string;
}): Promise<void> {
  const supabase = getSupabaseServerClient();
  const {
    companyId,
    conversationId,
    to,
    body,
    providerMessageId,
    messageType = "text",
  } = params;

  // Ensure conversation exists (linked to company + number).
  await ensureConversation({
    companyId,
    whatsappNumber: to,
    displayName: null,
  });

  const { error } = await supabase.from("whatsapp_messages").insert({
    conversation_id: conversationId,
    company_id: companyId,
    direction: "outbound",
    message_type: messageType,
    text_body: body,
    media_url: null,
    media_type: null,
    whatsapp_message_id: providerMessageId ?? `local_${Date.now()}`,
    status: "sent",
    provider_message_id: providerMessageId ?? null,
    error_message: null,
  });

  if (error) throw new Error(`Failed to store outbound message: ${error.message}`);

  await supabase
    .from("whatsapp_conversations")
    .update({
      last_message_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId);
}
