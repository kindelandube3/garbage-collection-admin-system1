import { normalizeWhatsappNumber, roundMoney } from "@/lib/billingMath";
import { findAreaById, listAreas } from "@/repositories/areaRepository";
import { listCustomerBills } from "@/repositories/billRepository";
import {
  type CustomerRecord,
  type ListCustomersParams,
  bulkInsertCustomers,
  createCustomer,
  findCustomerById,
  listCustomers,
  updateCustomer,
} from "@/repositories/customerRepository";
import { listCustomerPayments } from "@/repositories/paymentRepository";
import { findPlanById, listPlans } from "@/repositories/planRepository";
import { ValidationError } from "@/services/areaService";
import { recordAuditSafe } from "@/services/auditService";

export async function getCustomersPage(params: ListCustomersParams) {
  return listCustomers(params);
}

export async function addCustomer(
  companyId: string,
  input: {
    full_name?: string;
    whatsapp_number?: string;
    address?: string;
    area_id?: string;
    plan_id?: string;
  },
  actorUserId?: string
): Promise<CustomerRecord> {
  const fullName = (input.full_name || "").trim();
  const address = (input.address || "").trim();
  const normalizedPhone = normalizeWhatsappNumber(input.whatsapp_number || "");

  if (fullName.length < 2) {
    throw new ValidationError("Customer name must be at least 2 characters.");
  }
  if (!normalizedPhone) {
    throw new ValidationError(
      "WhatsApp number must be 10 to 15 digits (e.g. +260971234567 or +15550100099)."
    );
  }
  if (address.length < 3) {
    throw new ValidationError("Address must be at least 3 characters.");
  }
  if (!input.area_id || !input.plan_id) {
    throw new ValidationError("Both Area and Plan are required.");
  }

  const [area, plan] = await Promise.all([
    findAreaById(companyId, input.area_id),
    findPlanById(companyId, input.plan_id),
  ]);
  if (!area) throw new ValidationError("Selected area was not found.");
  if (!plan) throw new ValidationError("Selected plan was not found.");

  const customer = await createCustomer(companyId, {
    full_name: fullName,
    whatsapp_number: normalizedPhone,
    address,
    area_id: area.id,
    plan_id: plan.id,
  });

  await recordAuditSafe({
    companyId,
    actorUserId: actorUserId ?? null,
    action: "customer.created",
    entityType: "customer",
    entityId: customer.id,
    metadata: { full_name: fullName, area_id: area.id, plan_id: plan.id },
  });

  return customer;
}

export async function editCustomer(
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
  },
  actorUserId?: string
): Promise<CustomerRecord> {
  const existing = await findCustomerById(companyId, customerId);
  if (!existing) throw new ValidationError("Customer not found.");

  const patch: Parameters<typeof updateCustomer>[2] = {};

  if (input.full_name !== undefined) {
    const trimmed = input.full_name.trim();
    if (trimmed.length < 2) {
      throw new ValidationError("Customer name must be at least 2 characters.");
    }
    patch.full_name = trimmed;
  }
  if (input.whatsapp_number !== undefined) {
    const normalizedPhone = normalizeWhatsappNumber(input.whatsapp_number);
    if (!normalizedPhone) {
      throw new ValidationError(
        "WhatsApp number must be 10 to 15 digits (e.g. +260971234567)."
      );
    }
    patch.whatsapp_number = normalizedPhone;
  }
  if (input.address !== undefined) {
    const trimmed = input.address.trim();
    if (trimmed.length < 3) {
      throw new ValidationError("Address must be at least 3 characters.");
    }
    patch.address = trimmed;
  }
  if (input.area_id !== undefined) {
    const area = await findAreaById(companyId, input.area_id);
    if (!area) throw new ValidationError("Selected area was not found.");
    patch.area_id = area.id;
  }
  if (input.plan_id !== undefined) {
    const plan = await findPlanById(companyId, input.plan_id);
    if (!plan) throw new ValidationError("Selected plan was not found.");
    patch.plan_id = plan.id;
  }
  if (input.is_active !== undefined) patch.is_active = Boolean(input.is_active);
  if (input.whatsapp_opt_out !== undefined) {
    patch.whatsapp_opt_out = Boolean(input.whatsapp_opt_out);
  }

  const updated = await updateCustomer(companyId, customerId, patch);

  await recordAuditSafe({
    companyId,
    actorUserId: actorUserId ?? null,
    action: "customer.updated",
    entityType: "customer",
    entityId: customerId,
    metadata: { changed: Object.keys(patch) },
  });

  return updated;
}

export interface CsvImportBadRow {
  rowNumber: number;
  raw: string;
  reason: string;
}

export async function importCustomersCsv(
  companyId: string,
  csvText: string,
  actorUserId?: string
): Promise<{ importedCount: number; badRows: CsvImportBadRow[] }> {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new ValidationError(
      "CSV must contain a header row and at least one customer row (columns: full_name, whatsapp_number, address, area, plan)."
    );
  }

  const [areas, plans] = await Promise.all([
    listAreas(companyId),
    listPlans(companyId),
  ]);

  const areaByName = new Map(areas.map((a) => [a.name.toLowerCase(), a.id]));
  const planByName = new Map(plans.map((p) => [p.name.toLowerCase(), p.id]));

  const validRows: Array<{
    full_name: string;
    whatsapp_number: string;
    address: string;
    area_id: string;
    plan_id: string;
  }> = [];
  const badRows: CsvImportBadRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const raw = lines[i];
    const cols = raw.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const [fullName, phone, address, areaName, planName] = cols;

    if (!fullName || fullName.length < 2) {
      badRows.push({ rowNumber: i + 1, raw, reason: "Missing or short full_name" });
      continue;
    }
    const normalizedPhone = normalizeWhatsappNumber(phone || "");
    if (!normalizedPhone) {
      badRows.push({
        rowNumber: i + 1,
        raw,
        reason: "Invalid WhatsApp number (need 10–15 digits)",
      });
      continue;
    }
    if (!address || address.length < 3) {
      badRows.push({ rowNumber: i + 1, raw, reason: "Missing address" });
      continue;
    }
    const areaId = areaByName.get((areaName || "").toLowerCase());
    if (!areaId) {
      badRows.push({
        rowNumber: i + 1,
        raw,
        reason: `Unknown area "${areaName || ""}"`,
      });
      continue;
    }
    const planId = planByName.get((planName || "").toLowerCase());
    if (!planId) {
      badRows.push({
        rowNumber: i + 1,
        raw,
        reason: `Unknown plan "${planName || ""}"`,
      });
      continue;
    }

    validRows.push({
      full_name: fullName,
      whatsapp_number: normalizedPhone,
      address,
      area_id: areaId,
      plan_id: planId,
    });
  }

  const importedCount = await bulkInsertCustomers(companyId, validRows);

  await recordAuditSafe({
    companyId,
    actorUserId: actorUserId ?? null,
    action: "customer.imported",
    entityType: "customer",
    entityId: null,
    metadata: { importedCount, badRowCount: badRows.length },
  });

  return { importedCount, badRows };
}

export async function getCustomerStatement(
  companyId: string,
  customerId: string
) {
  const customer = await findCustomerById(companyId, customerId);
  if (!customer) {
    throw new ValidationError("Customer not found.");
  }

  const [bills, payments] = await Promise.all([
    listCustomerBills(companyId, customerId),
    listCustomerPayments(companyId, customerId),
  ]);

  const totalBilled = roundMoney(
    bills.reduce((sum, b) => sum + b.amount_due, 0)
  );
  const totalPaid = roundMoney(
    payments.reduce((sum, p) => sum + p.amount, 0)
  );
  const currentBalance = roundMoney(Math.max(0, totalBilled - totalPaid));

  return {
    customer,
    bills,
    payments,
    totals: {
      totalBilled,
      totalPaid,
      currentBalance,
    },
  };
}
