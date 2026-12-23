import {
  getDueSoonWindow,
  isValidBillingMonth,
  isValidIsoDate,
  roundMoney,
  validatePaymentAgainstBill,
} from "@/lib/billingMath";
import {
  findBillById,
  insertBills,
  listBills,
  listDueSoonBills,
  listExistingCustomerIdsForMonth,
  updateBillPaymentState,
} from "@/repositories/billRepository";
import { listActiveCustomersForBilling } from "@/repositories/customerRepository";
import {
  type PaymentMethod,
  VALID_PAYMENT_METHODS,
  createPaymentRecord,
  listPayments,
} from "@/repositories/paymentRepository";
import { recordAuditSafe } from "@/services/auditService";
import { ValidationError } from "@/services/areaService";

export async function getBillsList(params: {
  companyId: string;
  billingMonth?: string;
  status?: string;
  areaId?: string;
  page?: number;
  pageSize?: number;
}) {
  return listBills(params);
}

export async function runMonthlyBillRun(params: {
  companyId: string;
  userId: string;
  billingMonth: string;
  dueDate: string;
}): Promise<{
  billingMonth: string;
  createdCount: number;
  skippedAlreadyBilled: number;
  totalAmountBilled: number;
}> {
  if (!isValidBillingMonth(params.billingMonth)) {
    throw new ValidationError("Billing month must be in YYYY-MM format.");
  }
  if (!isValidIsoDate(params.dueDate)) {
    throw new ValidationError("Due date must be a valid YYYY-MM-DD date.");
  }

  const [activeCustomers, existingCustomerIds] = await Promise.all([
    listActiveCustomersForBilling(params.companyId),
    listExistingCustomerIdsForMonth(params.companyId, params.billingMonth),
  ]);

  const toCreate = activeCustomers.filter(
    (c) => !existingCustomerIds.has(c.id)
  );
  const skippedAlreadyBilled = activeCustomers.length - toCreate.length;

  const createdCount = await insertBills(
    toCreate.map((c) => ({
      company_id: params.companyId,
      customer_id: c.id,
      billing_month: params.billingMonth,
      amount_due: c.monthly_rate,
      due_date: params.dueDate,
      created_by_user_id: params.userId,
    }))
  );

  const totalAmountBilled = roundMoney(
    toCreate.reduce((sum, c) => sum + c.monthly_rate, 0)
  );

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.userId,
    action: "billing.run_created",
    entityType: "billing_run",
    entityId: null,
    metadata: {
      billingMonth: params.billingMonth,
      dueDate: params.dueDate,
      createdCount,
      skippedAlreadyBilled,
      totalAmountBilled,
    },
  });

  return {
    billingMonth: params.billingMonth,
    createdCount,
    skippedAlreadyBilled,
    totalAmountBilled,
  };
}

export async function recordBillPayment(params: {
  companyId: string;
  userId: string;
  billId: string;
  amount: number;
  method: string;
  reference?: string;
}) {
  if (!VALID_PAYMENT_METHODS.includes(params.method as PaymentMethod)) {
    throw new ValidationError(
      `Payment method must be one of: ${VALID_PAYMENT_METHODS.join(", ")}.`
    );
  }

  const bill = await findBillById(params.companyId, params.billId);
  if (!bill) {
    throw new ValidationError("Bill not found.");
  }

  const validation = validatePaymentAgainstBill(
    bill.amount_due,
    bill.amount_paid,
    params.amount
  );
  if (!validation.valid) {
    throw new ValidationError(validation.error);
  }

  const payment = await createPaymentRecord({
    company_id: params.companyId,
    bill_id: bill.id,
    customer_id: bill.customer_id,
    amount: params.amount,
    method: params.method as PaymentMethod,
    reference: params.reference,
    recorded_by_user_id: params.userId,
  });

  const updatedBill = await updateBillPaymentState(
    params.companyId,
    bill.id,
    validation.nextAmountPaid,
    validation.nextStatus
  );

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.userId,
    action: "payment.recorded",
    entityType: "payment",
    entityId: (payment as { id?: string }).id ?? null,
    metadata: {
      billId: bill.id,
      customerId: bill.customer_id,
      amount: params.amount,
      method: params.method,
      reference: params.reference ?? null,
      nextStatus: validation.nextStatus,
    },
  });

  return { payment, bill: updatedBill };
}

export async function getRecentPayments(companyId: string, limit = 50) {
  return listPayments(companyId, limit);
}

export async function getBillsDueInNext5Days(companyId: string) {
  const { fromDate, toDate } = getDueSoonWindow(new Date());
  const bills = await listDueSoonBills(companyId, fromDate, toDate);
  return { fromDate, toDate, bills };
}

export async function getFinanceReport(params: {
  companyId: string;
  billingMonth?: string;
  areaId?: string;
  status?: string;
}) {
  const { items } = await listBills({
    companyId: params.companyId,
    billingMonth: params.billingMonth,
    areaId: params.areaId,
    status: params.status,
    page: 1,
    pageSize: 200,
  });

  const totalBilled = roundMoney(
    items.reduce((sum, b) => sum + b.amount_due, 0)
  );
  const totalCollected = roundMoney(
    items.reduce((sum, b) => sum + b.amount_paid, 0)
  );
  const totalOutstanding = roundMoney(
    items.reduce((sum, b) => sum + b.balance, 0)
  );
  const overdueBills = items.filter((b) => b.is_overdue);
  const totalOverdue = roundMoney(
    overdueBills.reduce((sum, b) => sum + b.balance, 0)
  );
  const paidCount = items.filter((b) => b.status === "paid").length;
  const partPaidCount = items.filter((b) => b.status === "part_paid").length;
  const unpaidCount = items.filter((b) => b.status === "unpaid").length;

  return {
    items,
    summary: {
      billCount: items.length,
      paidCount,
      partPaidCount,
      unpaidCount,
      overdueCount: overdueBills.length,
      totalBilled,
      totalCollected,
      totalOutstanding,
      totalOverdue,
      collectionRate:
        totalBilled > 0
          ? Number(((totalCollected / totalBilled) * 100).toFixed(1))
          : 0,
    },
  };
}
