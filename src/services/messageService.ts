import { filterOptedInRecipients, getDueSoonWindow } from "@/lib/billingMath";
import { listBills, listDueSoonBills } from "@/repositories/billRepository";
import {
  listCompanyIdsByWhatsappNumber,
  listCustomers,
  setCustomerOptOutByNumber,
} from "@/repositories/customerRepository";
import {
  type MessageTemplate,
  VALID_TEMPLATES,
  enqueueMessages,
  listMessages,
  listQueuedOrRetryableMessages,
  updateMessageDelivery,
} from "@/repositories/messageRepository";
import { recordAuditSafe } from "@/services/auditService";
import { ValidationError } from "@/services/areaService";
import { sendWhatsappTemplate } from "@/services/whatsappProvider";

export type RecipientAudience = "customer" | "area" | "unpaid" | "all";

export interface RecipientTarget {
  customerId: string;
  fullName: string;
  whatsappNumber: string;
  whatsapp_opt_out: boolean;
  areaName?: string;
  billId?: string | null;
  amountDue?: number;
  dueDate?: string;
}

export async function resolveRecipients(params: {
  companyId: string;
  audience: RecipientAudience;
  customerId?: string;
  areaId?: string;
  billingMonth?: string;
}): Promise<{
  eligible: RecipientTarget[];
  skippedOptOut: number;
  totalMatched: number;
}> {
  let rawTargets: RecipientTarget[] = [];

  if (params.audience === "unpaid") {
    const billsRes = await listBills({
      companyId: params.companyId,
      billingMonth: params.billingMonth,
      areaId: params.areaId,
      page: 1,
      pageSize: 200,
    });
    const unpaidBills = billsRes.items.filter((b) => b.status !== "paid");
    const seen = new Set<string>();
    for (const bill of unpaidBills) {
      if (seen.has(bill.customer_id)) continue;
      seen.add(bill.customer_id);
      rawTargets.push({
        customerId: bill.customer_id,
        fullName: bill.customer_name || "Customer",
        whatsappNumber: bill.customer_whatsapp || "",
        whatsapp_opt_out: Boolean(bill.customer_opt_out),
        areaName: bill.area_name,
        billId: bill.id,
        amountDue: bill.balance,
        dueDate: bill.due_date,
      });
    }
  } else {
    const customersRes = await listCustomers({
      companyId: params.companyId,
      areaId: params.audience === "area" ? params.areaId : undefined,
      status: "active",
      page: 1,
      pageSize: 100,
    });
    const filtered =
      params.audience === "customer" && params.customerId
        ? customersRes.items.filter((c) => c.id === params.customerId)
        : customersRes.items;

    rawTargets = filtered.map((c) => ({
      customerId: c.id,
      fullName: c.full_name,
      whatsappNumber: c.whatsapp_number,
      whatsapp_opt_out: c.whatsapp_opt_out,
      areaName: c.area_name,
    }));
  }

  const { eligible, skippedOptOut } = filterOptedInRecipients(rawTargets);
  return {
    eligible,
    skippedOptOut,
    totalMatched: rawTargets.length,
  };
}

export async function queueTemplateMessages(params: {
  companyId: string;
  userId: string;
  templateName: string;
  audience: RecipientAudience;
  customerId?: string;
  areaId?: string;
  billingMonth?: string;
  scheduledFor?: string | null;
  newCollectionDate?: string;
  processImmediately?: boolean;
}) {
  if (!VALID_TEMPLATES.includes(params.templateName as MessageTemplate)) {
    throw new ValidationError(
      `Template must be one of: ${VALID_TEMPLATES.join(", ")}.`
    );
  }

  const resolved = await resolveRecipients({
    companyId: params.companyId,
    audience: params.audience,
    customerId: params.customerId,
    areaId: params.areaId,
    billingMonth: params.billingMonth,
  });

  if (resolved.eligible.length === 0) {
    return {
      queuedCount: 0,
      skippedOptOut: resolved.skippedOptOut,
      processedCount: 0,
      deliveredCount: 0,
      failedCount: 0,
    };
  }

  const queued = await enqueueMessages(
    resolved.eligible.map((target) => ({
      company_id: params.companyId,
      customer_id: target.customerId,
      bill_id: target.billId ?? null,
      template_name: params.templateName as MessageTemplate,
      recipient_number: target.whatsappNumber,
      payload_json: {
        name: target.fullName,
        area: target.areaName || "",
        amount: target.amountDue ?? null,
        dueDate: target.dueDate ?? null,
        newCollectionDate: params.newCollectionDate || null,
      },
      scheduled_for: params.scheduledFor || null,
      created_by_user_id: params.userId,
    }))
  );

  if (queued.length > 0) {
    await recordAuditSafe({
      companyId: params.companyId,
      actorUserId: params.userId,
      action: "messages.queued",
      entityType: "message_batch",
      entityId: null,
      metadata: {
        templateName: params.templateName,
        audience: params.audience,
        queuedCount: queued.length,
        skippedOptOut: resolved.skippedOptOut,
        scheduledFor: params.scheduledFor || null,
      },
    });
  }

  if (params.processImmediately && !params.scheduledFor) {
    const processed = await processMessageQueue(params.companyId);
    return {
      queuedCount: queued.length,
      skippedOptOut: resolved.skippedOptOut,
      ...processed,
    };
  }

  return {
    queuedCount: queued.length,
    skippedOptOut: resolved.skippedOptOut,
    processedCount: 0,
    deliveredCount: 0,
    failedCount: 0,
  };
}

export async function queueDueSoonReminders(
  companyId: string,
  userId: string,
  processImmediately = true
) {
  const { fromDate, toDate } = getDueSoonWindow(new Date());
  const dueSoonBills = await listDueSoonBills(companyId, fromDate, toDate);
  const { eligible, skippedOptOut } = filterOptedInRecipients(
    dueSoonBills.map((b) => ({
      ...b,
      whatsapp_opt_out: Boolean(b.customer_opt_out),
    }))
  );

  const queued = await enqueueMessages(
    eligible.map((bill) => ({
      company_id: companyId,
      customer_id: bill.customer_id,
      bill_id: bill.id,
      template_name: "bill_due_5_days",
      recipient_number: bill.customer_whatsapp || "",
      payload_json: {
        name: bill.customer_name || "",
        amount: bill.balance,
        dueDate: bill.due_date,
        area: bill.area_name || "",
      },
      created_by_user_id: userId,
    }))
  );

  if (queued.length > 0) {
    await recordAuditSafe({
      companyId,
      actorUserId: userId,
      action: "messages.reminders_queued",
      entityType: "message_batch",
      entityId: null,
      metadata: {
        templateName: "bill_due_5_days",
        fromDate,
        toDate,
        queuedCount: queued.length,
        skippedOptOut,
      },
    });
  }

  const processed =
    processImmediately && queued.length > 0
      ? await processMessageQueue(companyId)
      : { processedCount: 0, deliveredCount: 0, failedCount: 0 };

  return {
    fromDate,
    toDate,
    queuedCount: queued.length,
    skippedOptOut,
    ...processed,
  };
}

export async function processMessageQueue(companyId: string) {
  const batch = await listQueuedOrRetryableMessages(companyId, 3, 25);
  let deliveredCount = 0;
  let failedCount = 0;

  for (const msg of batch) {
    const params = [
      String(msg.payload_json?.name || ""),
      String(msg.payload_json?.amount || ""),
      String(msg.payload_json?.dueDate || msg.payload_json?.newCollectionDate || ""),
      String(msg.payload_json?.area || ""),
    ].filter(Boolean);

    const result = await sendWhatsappTemplate({
      to: msg.recipient_number,
      templateName: msg.template_name,
      parameters: params,
    });

    if (result.ok) {
      deliveredCount += 1;
      await updateMessageDelivery(companyId, msg.id, {
        status: result.mode === "mock" ? "delivered" : "sent",
        retry_count: msg.retry_count + 1,
        sent_at: new Date().toISOString(),
        provider_message_id: result.providerMessageId || null,
        error_message: null,
      });
    } else {
      failedCount += 1;
      await updateMessageDelivery(companyId, msg.id, {
        status: "failed",
        retry_count: msg.retry_count + 1,
        error_message: result.errorMessage || "Delivery failed",
      });
    }
  }

  const result = {
    processedCount: batch.length,
    deliveredCount,
    failedCount,
  };

  if (result.processedCount > 0) {
    await recordAuditSafe({
      companyId,
      actorUserId: null,
      action: "messages.queue_processed",
      entityType: "message_batch",
      entityId: null,
      metadata: result,
    });
  }

  return result;
}

export async function getMessageLog(params: {
  companyId: string;
  status?: string;
  templateName?: string;
  customerId?: string;
}) {
  return listMessages(params);
}

export async function handleInboundStopReply(
  fromNumber: string,
  textBody: string,
  companyId?: string
): Promise<{ optedOut: boolean; updatedCustomers: number }> {
  const normalized = textBody.trim().toUpperCase();
  if (normalized === "STOP" || normalized === "UNSUBSCRIBE") {
    const cleaned = fromNumber.trim();
    if (!cleaned) return { optedOut: true, updatedCustomers: 0 };

    const companyIds = companyId
      ? [companyId]
      : await listCompanyIdsByWhatsappNumber(cleaned);

    let updatedCustomers = 0;
    for (const id of companyIds) {
      const updated = await setCustomerOptOutByNumber(id, cleaned, true);
      updatedCustomers += updated;
      if (updated > 0) {
        await recordAuditSafe({
          companyId: id,
          actorUserId: null,
          action: "customer.whatsapp_opt_out",
          entityType: "customer",
          entityId: null,
          metadata: {
            source: "whatsapp_webhook",
            keyword: normalized,
            updatedCustomers: updated,
            numberMasked: cleaned.length > 4 ? `***${cleaned.slice(-4)}` : "***",
          },
        });
      }
    }
    return { optedOut: true, updatedCustomers };
  }
  return { optedOut: false, updatedCustomers: 0 };
}
