import { hashPassword } from "@/lib/auth/password";
import type { UserRole } from "@/lib/auth/roles";
import { listAuditLogs } from "@/repositories/auditLogRepository";
import { listBills } from "@/repositories/billRepository";
import { getCompanyById, updateCompany } from "@/repositories/companyRepository";
import { listMessages } from "@/repositories/messageRepository";
import { listPayments } from "@/repositories/paymentRepository";
import {
  createStaff,
  listStaff,
  updateStaff,
} from "@/repositories/staffRepository";
import { recordAuditSafe } from "@/services/auditService";
import { ValidationError } from "@/services/areaService";

const VALID_ROLES: readonly UserRole[] = [
  "admin",
  "finance",
  "operations",
  "supervisor",
  "support",
  "fleet_manager",
];

function formatAuditSummary(action: string, metadata: Record<string, unknown>): string {
  switch (action) {
    case "staff.created":
      return `Created staff account ${String(metadata.email ?? "")} (${String(metadata.role ?? "")})`;
    case "staff.updated":
      return `Updated staff account (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "company.updated":
      return `Updated company profile (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "billing.run_created":
      return `Ran billing for ${String(metadata.billingMonth ?? "")}: ${String(metadata.createdCount ?? 0)} created, ${String(metadata.skippedAlreadyBilled ?? 0)} skipped`;
    case "payment.recorded":
      return `Recorded ${String(metadata.method ?? "payment").replace("_", " ")} payment of ${Number(metadata.amount ?? 0).toFixed(2)}`;
    case "messages.queued":
      return `Queued WhatsApp "${String(metadata.templateName ?? "")}" to ${String(metadata.queuedCount ?? 0)} recipient(s)`;
    case "messages.reminders_queued":
      return `Queued due-soon reminders for ${String(metadata.queuedCount ?? 0)} bill(s)`;
    case "messages.queue_processed":
      return `Processed message queue: ${String(metadata.deliveredCount ?? 0)} delivered, ${String(metadata.failedCount ?? 0)} failed`;
    case "customer.whatsapp_opt_out":
      return `WhatsApp opt-out recorded (${String(metadata.numberMasked ?? "number")})`;
    case "customer.created":
      return `Created customer ${String(metadata.full_name ?? "")}`.trim();
    case "customer.updated":
      return `Updated customer (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "customer.imported":
      return `Imported customers (${String(metadata.importedCount ?? 0)} imported, ${String(metadata.badRowCount ?? 0)} bad rows)`;
    case "area.created":
      return `Created area ${String(metadata.name ?? "")}`.trim();
    case "area.updated":
      return `Updated area (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "plan.created":
      return `Created plan ${String(metadata.name ?? "")}`.trim();
    case "plan.updated":
      return `Updated plan (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "vehicle.created":
      return `Created vehicle ${String(metadata.registration_number ?? "")}`.trim();
    case "vehicle.updated":
      return `Updated vehicle (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "fleet.maintenance_logged":
      return `Logged vehicle maintenance (${String(metadata.record_type ?? "service")})`;
    case "driver.created":
      return `Created driver/staff (${String(metadata.role_type ?? "driver")})`;
    case "driver.updated":
      return `Updated driver/staff (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "schedule.created":
      return `Created schedule (${String(metadata.collection_day ?? "")})`.trim();
    case "schedule.updated":
      return `Updated schedule (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "schedule.assignments_generated":
      return `Generated schedule assignments for ${String(metadata.targetDate ?? "")}`.trim();
    case "complaint.created":
      return `Logged complaint (${String(metadata.category ?? "complaint")})`;
    case "complaint.updated":
      return `Updated complaint (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "request.created":
      return `Created service request (${String(metadata.category ?? "request")})`;
    case "request.updated":
      return `Updated service request (${Array.isArray(metadata.changed) ? metadata.changed.join(", ") : "details"})`;
    case "disposal.created":
      return `Recorded disposal (${String(metadata.quantity_kg ?? 0)} kg)`;
    default:
      return action.replace(/[._]/g, " ");
  }
}

function auditTypeFromAction(action: string): "bill" | "payment" | "message" {
  if (action.startsWith("payment.") || action.startsWith("disposal.")) return "payment";
  if (action.startsWith("messages.") || action.startsWith("complaint.") || action.startsWith("request.")) return "message";
  if (action.startsWith("billing.")) return "bill";
  // staff/company/customer/ops events display fine in the existing UI badge set
  return "bill";
}

export async function getAdminOverview(companyId: string) {
  const [company, staff, recentBills, recentPayments, recentMessages, auditLogs] =
    await Promise.all([
      getCompanyById(companyId),
      listStaff(companyId),
      listBills({ companyId, page: 1, pageSize: 15 }),
      listPayments(companyId, 15),
      listMessages({ companyId, limit: 15 }),
      listAuditLogs({ companyId, limit: 25 }).catch(() => []),
    ]);

  const staffNameById = new Map(staff.map((s) => [s.id, s.full_name]));

  const derivedActivity = [
    ...recentBills.items.map((b) => ({
      id: `bill-${b.id}`,
      type: "bill" as const,
      summary: `Created ${b.billing_month} bill for ${b.customer_name || "customer"} (${b.amount_due.toFixed(2)})`,
      actor:
        (b.created_by_user_id && staffNameById.get(b.created_by_user_id)) ||
        "Staff",
      timestamp: b.created_at,
    })),
    ...recentPayments.map((p) => ({
      id: `pay-${p.id}`,
      type: "payment" as const,
      summary: `Recorded ${p.method.replace("_", " ")} payment of ${p.amount.toFixed(2)} for ${p.customer_name || "customer"}`,
      actor:
        p.recorded_by_name ||
        (p.recorded_by_user_id && staffNameById.get(p.recorded_by_user_id)) ||
        "Staff",
      timestamp: p.created_at,
    })),
    ...recentMessages.map((m) => ({
      id: `msg-${m.id}`,
      type: "message" as const,
      summary: `WhatsApp "${m.template_name}" (${m.status}) to ${m.customer_name || m.recipient_number}`,
      actor:
        (m.created_by_user_id && staffNameById.get(m.created_by_user_id)) ||
        "Staff",
      timestamp: m.created_at,
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 25);

  const auditActivity = (auditLogs || []).map((log) => ({
    id: `audit-${log.id}`,
    type: auditTypeFromAction(log.action),
    summary: formatAuditSummary(
      log.action,
      (log.metadata_json as Record<string, unknown>) || {}
    ),
    actor:
      (log.actor_user_id && staffNameById.get(log.actor_user_id)) ||
      (log.actor_user_id ? "Staff" : "System"),
    timestamp: log.created_at,
  }));

  // Prefer real audit log entries when present; fall back to derived activity.
  const activity = (auditActivity.length > 0 ? auditActivity : derivedActivity).slice(0, 25);

  return { company, staff, activity };
}

export async function addStaffAccount(
  companyId: string,
  input: {
    full_name?: string;
    email?: string;
    password?: string;
    role?: string;
  },
  actorUserId?: string
) {
  const fullName = (input.full_name || "").trim();
  const email = (input.email || "").trim().toLowerCase();
  const password = input.password || "";
  const role = input.role as UserRole;

  if (fullName.length < 2) {
    throw new ValidationError("Full name must be at least 2 characters.");
  }
  if (!email.includes("@")) {
    throw new ValidationError("A valid email address is required.");
  }
  if (password.length < 8) {
    throw new ValidationError("Password must be at least 8 characters.");
  }
  if (!VALID_ROLES.includes(role)) {
    throw new ValidationError(
      "Role must be one of: admin, finance, operations, supervisor, support, fleet_manager."
    );
  }

  const staff = await createStaff({
    company_id: companyId,
    full_name: fullName,
    email,
    password_hash: hashPassword(password),
    role,
  });

  await recordAuditSafe({
    companyId,
    actorUserId: actorUserId ?? null,
    action: "staff.created",
    entityType: "user",
    entityId: staff.id,
    metadata: { email: staff.email, role: staff.role, full_name: staff.full_name },
  });

  return staff;
}

export async function editStaffAccount(
  companyId: string,
  actorUserId: string,
  targetUserId: string,
  input: { full_name?: string; role?: string; is_active?: boolean }
) {
  if (targetUserId === actorUserId && input.is_active === false) {
    throw new ValidationError("You cannot deactivate your own admin account.");
  }

  const patch: { full_name?: string; role?: UserRole; is_active?: boolean } =
    {};
  if (input.full_name !== undefined) {
    const trimmed = input.full_name.trim();
    if (trimmed.length < 2) {
      throw new ValidationError("Full name must be at least 2 characters.");
    }
    patch.full_name = trimmed;
  }
  if (input.role !== undefined) {
    if (!VALID_ROLES.includes(input.role as UserRole)) {
      throw new ValidationError(
        "Role must be one of: admin, finance, operations, supervisor, support, fleet_manager."
      );
    }
    patch.role = input.role as UserRole;
  }
  if (input.is_active !== undefined) {
    patch.is_active = Boolean(input.is_active);
  }

  const staff = await updateStaff(companyId, targetUserId, patch);

  await recordAuditSafe({
    companyId,
    actorUserId,
    action: "staff.updated",
    entityType: "user",
    entityId: targetUserId,
    metadata: {
      changed: Object.keys(patch),
      role: staff.role,
      is_active: staff.is_active,
    },
  });

  return staff;
}

export async function editCompanyProfile(
  companyId: string,
  input: { name?: string; currency?: string },
  actorUserId?: string
) {
  const patch: { name?: string; currency?: string } = {};
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (trimmed.length < 2) {
      throw new ValidationError("Company name must be at least 2 characters.");
    }
    patch.name = trimmed;
  }
  if (input.currency !== undefined) {
    const code = input.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      throw new ValidationError("Currency must be a 3-letter ISO code (e.g. ZMW).");
    }
    patch.currency = code;
  }
  const company = await updateCompany(companyId, patch);

  await recordAuditSafe({
    companyId,
    actorUserId: actorUserId ?? null,
    action: "company.updated",
    entityType: "company",
    entityId: companyId,
    metadata: { changed: Object.keys(patch) },
  });

  return company;
}
