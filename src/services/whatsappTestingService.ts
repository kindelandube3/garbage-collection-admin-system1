import {
  isValidInternationalPhone,
  MAX_WHATSAPP_TEST_RECIPIENTS,
  normalizeInternationalPhone,
  WHATSAPP_NOTIFICATION_SPECS,
} from "@/lib/whatsapp/phoneValidation";
import {
  createWhatsappTestRecipient,
  deleteWhatsappTestRecipient,
  findWhatsappTestRecipientById,
  insertWhatsappTestMessage,
  listWhatsappTestMessages,
  listWhatsappTestRecipients,
  recordWebhookEventOnce,
  updateMessageDeliveryStatusByWamid,
  updateWhatsappTestRecipient,
} from "@/repositories/whatsappTestingRepository";
import { ValidationError } from "@/services/areaService";
import { recordAuditSafe } from "@/services/auditService";
import {
  checkMetaCloudConnection,
  getWhatsappConfigStatus,
  sendMetaCloudMessage,
} from "@/services/whatsappProvider";

export async function getWhatsappTestingDashboard(companyId: string) {
  const [connection, recipients, messages] = await Promise.all([
    checkMetaCloudConnection(),
    listWhatsappTestRecipients(companyId),
    listWhatsappTestMessages(companyId, 100),
  ]);

  const config = getWhatsappConfigStatus();
  const verifiedCount = recipients.filter(
    (r) => r.verification_status === "verified" && r.meta_authorized
  ).length;
  const lastMessage = messages[0] || null;

  return {
    mode: "testing" as const,
    maxRecipients: MAX_WHATSAPP_TEST_RECIPIENTS,
    config: {
      apiVersion: config.apiVersion,
      phoneNumberId: config.phoneNumberId,
      businessAccountId: config.businessAccountId,
      testPhoneNumber: connection.displayPhoneNumber || config.testPhoneNumber || "Not configured",
      hasAccessToken: config.hasAccessToken,
      hasVerifyToken: config.hasVerifyToken,
    },
    connection,
    stats: {
      registeredRecipients: recipients.length,
      verifiedRecipients: verifiedCount,
      remainingSlots: Math.max(0, MAX_WHATSAPP_TEST_RECIPIENTS - recipients.length),
      totalMessagesSent: messages.length,
    },
    lastMessage,
    recipients,
    messages,
    notificationTypes: WHATSAPP_NOTIFICATION_SPECS,
  };
}

export async function addWhatsappTestRecipient(params: {
  companyId: string;
  actorUserId: string;
  recipientName: string;
  phoneNumber: string;
  customerId?: string | null;
  metaAuthorized?: boolean;
  notes?: string | null;
}) {
  const recipientName = (params.recipientName || "").trim();
  const normalizedPhone = normalizeInternationalPhone(params.phoneNumber || "");

  if (recipientName.length < 2) {
    throw new ValidationError("Recipient name must be at least 2 characters.");
  }
  if (!isValidInternationalPhone(normalizedPhone)) {
    throw new ValidationError(
      "Enter a valid international phone number in E.164 format (for example +260971234567)."
    );
  }

  const existing = await listWhatsappTestRecipients(params.companyId);
  if (existing.length >= MAX_WHATSAPP_TEST_RECIPIENTS) {
    throw new ValidationError(
      `Testing mode allows a maximum of ${MAX_WHATSAPP_TEST_RECIPIENTS} authorized test recipients. Remove an existing recipient before adding another.`
    );
  }
  if (existing.some((r) => r.phone_number === normalizedPhone)) {
    throw new ValidationError("This phone number is already registered in your test recipients list.");
  }

  const created = await createWhatsappTestRecipient({
    company_id: params.companyId,
    recipient_name: recipientName,
    phone_number: normalizedPhone,
    customer_id: params.customerId || null,
    meta_authorized: Boolean(params.metaAuthorized),
    verification_status: params.metaAuthorized ? "verified" : "pending",
    notes: params.notes?.trim() || null,
    created_by_user_id: params.actorUserId,
  });

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: "whatsapp_testing.recipient_added",
    entityType: "whatsapp_test_recipient",
    entityId: String(created.id),
    metadata: { recipientName, phoneNumber: normalizedPhone },
  });

  return created;
}

export async function editWhatsappTestRecipient(params: {
  companyId: string;
  actorUserId: string;
  recipientId: string;
  recipientName?: string;
  phoneNumber?: string;
  metaAuthorized?: boolean;
  verificationStatus?: "pending" | "verified" | "unauthorized";
  notes?: string | null;
}) {
  const existing = await findWhatsappTestRecipientById(params.companyId, params.recipientId);
  if (!existing) throw new ValidationError("Test recipient not found.");

  const patch: Record<string, unknown> = {};
  if (params.recipientName !== undefined) {
    const name = params.recipientName.trim();
    if (name.length < 2) throw new ValidationError("Recipient name must be at least 2 characters.");
    patch.recipient_name = name;
  }
  if (params.phoneNumber !== undefined) {
    const normalized = normalizeInternationalPhone(params.phoneNumber);
    if (!isValidInternationalPhone(normalized)) {
      throw new ValidationError("Enter a valid international phone number (e.g. +260971234567).");
    }
    patch.phone_number = normalized;
  }
  if (params.metaAuthorized !== undefined) {
    patch.meta_authorized = Boolean(params.metaAuthorized);
    if (params.verificationStatus === undefined) {
      patch.verification_status = params.metaAuthorized ? "verified" : "pending";
    }
  }
  if (params.verificationStatus !== undefined) {
    patch.verification_status = params.verificationStatus;
  }
  if (params.notes !== undefined) {
    patch.notes = params.notes?.trim() || null;
  }

  const updated = await updateWhatsappTestRecipient(params.companyId, params.recipientId, patch);
  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: "whatsapp_testing.recipient_updated",
    entityType: "whatsapp_test_recipient",
    entityId: params.recipientId,
    metadata: patch,
  });
  return updated;
}

export async function removeWhatsappTestRecipient(params: {
  companyId: string;
  actorUserId: string;
  recipientId: string;
}) {
  const existing = await findWhatsappTestRecipientById(params.companyId, params.recipientId);
  if (!existing) throw new ValidationError("Test recipient not found.");
  await deleteWhatsappTestRecipient(params.companyId, params.recipientId);
  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: "whatsapp_testing.recipient_removed",
    entityType: "whatsapp_test_recipient",
    entityId: params.recipientId,
    metadata: { phoneNumber: existing.phone_number },
  });
  return { ok: true };
}

export async function sendTestingWhatsappMessage(params: {
  companyId: string;
  actorUserId: string;
  recipientId: string;
  notificationType: string;
  sendMode: "template" | "text";
  templateName?: string;
  customMessage?: string;
}) {
  const recipient = await findWhatsappTestRecipientById(params.companyId, params.recipientId);
  if (!recipient) {
    throw new ValidationError(
      "Recipient not found. Testing mode only permits sending to your 5 registered test recipients."
    );
  }

  const spec =
    WHATSAPP_NOTIFICATION_SPECS.find((s) => s.key === params.notificationType) ||
    WHATSAPP_NOTIFICATION_SPECS[0];
  const templateName = (params.templateName || spec.defaultTemplate || "hello_world").trim();
  const messageBody =
    params.sendMode === "text"
      ? (params.customMessage || spec.defaultSampleMessage).trim()
      : `Template: ${templateName} (${spec.label})`;

  const sendResult = await sendMetaCloudMessage({
    to: recipient.phone_number,
    sendMode: params.sendMode,
    templateName,
    textBody: params.sendMode === "text" ? messageBody : undefined,
  });

  // Update recipient verification status honestly based on real Meta API response
  if (sendResult.unauthorizedRecipient) {
    await updateWhatsappTestRecipient(params.companyId, recipient.id, {
      meta_authorized: false,
      verification_status: "unauthorized",
    });
  } else if (sendResult.ok && recipient.verification_status !== "verified") {
    await updateWhatsappTestRecipient(params.companyId, recipient.id, {
      meta_authorized: true,
      verification_status: "verified",
    });
  }

  const logged = await insertWhatsappTestMessage({
    company_id: params.companyId,
    recipient_id: recipient.id,
    customer_id: recipient.customer_id,
    recipient_name: recipient.recipient_name,
    recipient_phone: recipient.phone_number,
    customer_number: recipient.customer_number || null,
    notification_type: spec.key,
    template_name: params.sendMode === "text" ? "session_text" : templateName,
    message_body: messageBody,
    mode: "testing",
    delivery_status: sendResult.status, // 'submitted' if accepted by Meta, 'failed' if rejected
    whatsapp_message_id: sendResult.whatsappMessageId || null,
    error_code: sendResult.errorCode || null,
    error_message: sendResult.errorMessage || null,
    sent_by_user_id: params.actorUserId,
  });

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: sendResult.ok ? "whatsapp_testing.message_submitted" : "whatsapp_testing.message_failed",
    entityType: "whatsapp_test_message",
    entityId: logged.id,
    metadata: {
      recipientPhone: recipient.phone_number,
      notificationType: spec.key,
      whatsappMessageId: sendResult.whatsappMessageId || null,
      errorCode: sendResult.errorCode || null,
    },
  });

  return {
    ok: sendResult.ok,
    message: logged,
    tokenExpired: Boolean(sendResult.tokenExpired),
    unauthorizedRecipient: Boolean(sendResult.unauthorizedRecipient),
    errorMessage: sendResult.errorMessage || null,
  };
}

export interface MetaWebhookStatusItem {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: Array<{ code?: number; title?: string; message?: string }>;
}

export async function processMetaDeliveryStatuses(
  statuses: MetaWebhookStatusItem[]
): Promise<{ processed: number; duplicatesSkipped: number }> {
  let processed = 0;
  let duplicatesSkipped = 0;

  for (const item of statuses) {
    const wamid = item.id?.trim();
    const rawStatus = item.status?.trim().toLowerCase();
    const rawTs = item.timestamp?.trim() || "0";

    if (!wamid || !rawStatus) continue;
    if (!["sent", "delivered", "read", "failed"].includes(rawStatus)) continue;

    const dedupeKey = `${wamid}:${rawStatus}:${rawTs}`;
    const isNew = await recordWebhookEventOnce({
      dedupeKey,
      whatsappMessageId: wamid,
      status: rawStatus,
      rawTimestamp: rawTs,
    });
    if (!isNew) {
      duplicatesSkipped += 1;
      continue;
    }

    const firstErr = item.errors?.[0];
    await updateMessageDeliveryStatusByWamid({
      whatsappMessageId: wamid,
      status: rawStatus as "sent" | "delivered" | "read" | "failed",
      errorCode: firstErr?.code ? String(firstErr.code) : null,
      errorMessage: firstErr?.message || firstErr?.title || null,
    });
    processed += 1;
  }

  return { processed, duplicatesSkipped };
}
