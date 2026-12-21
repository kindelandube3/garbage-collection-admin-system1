import { roundMoney } from "@/lib/billingMath";
import { listAreas } from "@/repositories/areaRepository";
import { listBills } from "@/repositories/billRepository";
import { getCompanyById } from "@/repositories/companyRepository";
import { listCustomers } from "@/repositories/customerRepository";
import { listMessages } from "@/repositories/messageRepository";
import { listPayments } from "@/repositories/paymentRepository";

export async function getDashboardSummary(
  companyId: string,
  billingMonth?: string
) {
  const currentMonth =
    billingMonth || new Date().toISOString().slice(0, 7);

  const [
    company,
    areas,
    activeCustomersRes,
    inactiveCustomersRes,
    monthBillsRes,
    allBillsRes,
    recentPayments,
    recentMessages,
  ] = await Promise.all([
    getCompanyById(companyId),
    listAreas(companyId),
    listCustomers({ companyId, status: "active", page: 1, pageSize: 1 }),
    listCustomers({ companyId, status: "inactive", page: 1, pageSize: 1 }),
    listBills({ companyId, billingMonth: currentMonth, page: 1, pageSize: 200 }),
    listBills({ companyId, page: 1, pageSize: 200 }),
    listPayments(companyId, 6),
    listMessages({ companyId, limit: 20 }),
  ]);

  const monthBills = monthBillsRes.items;
  const amountBilledThisMonth = roundMoney(
    monthBills.reduce((sum, b) => sum + b.amount_due, 0)
  );
  const amountCollectedThisMonth = roundMoney(
    monthBills.reduce((sum, b) => sum + b.amount_paid, 0)
  );
  const amountOutstandingThisMonth = roundMoney(
    monthBills.reduce((sum, b) => sum + b.balance, 0)
  );
  const collectionRate =
    amountBilledThisMonth > 0
      ? Number(
          ((amountCollectedThisMonth / amountBilledThisMonth) * 100).toFixed(1)
        )
      : 0;

  // Monthly trend grouped by billing_month (up to 6 most recent months)
  const byMonthMap = new Map<
    string,
    { month: string; billed: number; collected: number }
  >();
  for (const bill of allBillsRes.items) {
    const existing = byMonthMap.get(bill.billing_month) || {
      month: bill.billing_month,
      billed: 0,
      collected: 0,
    };
    existing.billed = roundMoney(existing.billed + bill.amount_due);
    existing.collected = roundMoney(existing.collected + bill.amount_paid);
    byMonthMap.set(bill.billing_month, existing);
  }
  const monthlyTrend = Array.from(byMonthMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-6);

  const deliveredMessages = recentMessages.filter(
    (m) => m.status === "sent" || m.status === "delivered" || m.status === "read"
  ).length;
  const failedMessages = recentMessages.filter(
    (m) => m.status === "failed"
  ).length;

  return {
    company: company || { id: companyId, name: "KINVCFLOW", currency: "ZMW" },
    billingMonth: currentMonth,
    kpis: {
      activeCustomers: activeCustomersRes.total,
      inactiveCustomers: inactiveCustomersRes.total,
      totalCustomers: activeCustomersRes.total + inactiveCustomersRes.total,
      amountBilledThisMonth,
      amountCollectedThisMonth,
      amountOutstandingThisMonth,
      collectionRate,
      overdueBillsCount: monthBills.filter((b) => b.is_overdue).length,
      messagesDelivered: deliveredMessages,
      messagesFailed: failedMessages,
      messagesTotal: recentMessages.length,
    },
    areas: areas.map((a) => ({
      id: a.id,
      name: a.name,
      collectionDay: a.collection_day,
      customerCount: a.customer_count || 0,
    })),
    monthlyTrend,
    recentPayments,
    recentMessages: recentMessages.slice(0, 6),
  };
}
