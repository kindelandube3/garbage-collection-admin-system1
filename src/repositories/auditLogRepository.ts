import { getSupabaseServerClient } from "@/lib/supabaseServer";

export interface AuditLogRecord {
  id: string;
  company_id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export async function createAuditLog(input: {
  company_id: string;
  actor_user_id?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  metadata_json?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getSupabaseServerClient();
  const { error } = await supabase.from("audit_logs").insert({
    company_id: input.company_id,
    actor_user_id: input.actor_user_id ?? null,
    action: input.action,
    entity_type: input.entity_type,
    entity_id: input.entity_id ?? null,
    metadata_json: input.metadata_json ?? {},
  });

  if (error) {
    throw new Error(`Failed to write audit log: ${error.message}`);
  }
}

export async function listAuditLogs(params: {
  companyId: string;
  limit?: number;
}): Promise<AuditLogRecord[]> {
  const supabase = getSupabaseServerClient();
  const limit = Math.min(100, Math.max(1, params.limit ?? 25));
  const { data, error } = await supabase
    .from("audit_logs")
    .select(
      "id, company_id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at"
    )
    .eq("company_id", params.companyId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to list audit logs: ${error.message}`);
  }

  return (data as AuditLogRecord[]) || [];
}
