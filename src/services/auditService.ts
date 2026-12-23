import { createAuditLog, listAuditLogs } from "@/repositories/auditLogRepository";

export interface AuditEventInput {
  companyId: string;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Best-effort audit write. Never throws — audit logging must not break the
 * primary business action. Failures are reported to server logs.
 */
export async function recordAuditSafe(event: AuditEventInput): Promise<void> {
  try {
    await createAuditLog({
      company_id: event.companyId,
      actor_user_id: event.actorUserId ?? null,
      action: event.action,
      entity_type: event.entityType,
      entity_id: event.entityId ?? null,
      metadata_json: event.metadata ?? {},
    });
  } catch (error) {
    console.error("[audit] failed to write audit log", {
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId ?? null,
      companyId: event.companyId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function getAuditLogs(companyId: string, limit = 25) {
  return listAuditLogs({ companyId, limit });
}
