import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { getFinanceReport } from "@/services/billingService";

function csvEscape(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "finance"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const report = await getFinanceReport({
      companyId: auth.session.companyId,
      billingMonth: sp.get("billingMonth") || undefined,
      areaId: sp.get("areaId") || undefined,
      status: sp.get("status") || undefined,
    });

    const header = [
      "Billing Month",
      "Customer",
      "WhatsApp",
      "Area",
      "Amount Due",
      "Amount Paid",
      "Balance",
      "Due Date",
      "Status",
      "Overdue",
    ].join(",");

    const rows = report.items.map((b) =>
      [
        csvEscape(b.billing_month),
        csvEscape(b.customer_name || ""),
        csvEscape(b.customer_whatsapp || ""),
        csvEscape(b.area_name || ""),
        b.amount_due.toFixed(2),
        b.amount_paid.toFixed(2),
        b.balance.toFixed(2),
        csvEscape(b.due_date),
        csvEscape(b.status),
        b.is_overdue ? "Yes" : "No",
      ].join(",")
    );

    const csv = [header, ...rows].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kinvcflow-finance-report.csv"`,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to export finance CSV";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
