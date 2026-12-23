import { NextRequest, NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { roundMoney } from "@/lib/billingMath";
import { ValidationError } from "@/services/areaService";

const ALLOWED_METHODS = ["cash", "mobile_money", "bank", "other"];

export async function POST(request: NextRequest) {
  const auth = await requireCustomerSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { companyId, customerId } = auth.session;
  try {
    const body = (await request.json()) as {
      billId?: string;
      amount?: number;
      method?: string;
      reference?: string;
      notes?: string;
    };
    const billId = String(body.billId || "");
    const rawAmount = Number(body.amount);
    const method = String(body.method || "mobile_money");
    const reference = (body.reference || "").trim().slice(0, 120);
    const notes = (body.notes || "").trim().slice(0, 500);

    if (!billId) throw new ValidationError("Bill is required.");
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      throw new ValidationError("Payment amount must be greater than zero.");
    }
    const amount = roundMoney(rawAmount);
    if (amount <= 0) throw new ValidationError("Payment amount must be greater than zero.");
    if (!ALLOWED_METHODS.includes(method)) throw new ValidationError("Invalid payment method.");

    const supabase = getSupabaseServerClient();
    // Verify the bill belongs to this customer within their company.
    const { data: bill, error: billErr } = await supabase
      .from("bills")
      .select("id, company_id, customer_id, amount_due, amount_paid, status")
      .eq("company_id", companyId)
      .eq("customer_id", customerId)
      .eq("id", billId)
      .maybeSingle();
    if (billErr) throw new Error(billErr.message);
    if (!bill) throw new ValidationError("Bill not found.");
    if (bill.status === "paid") throw new ValidationError("This bill is already fully paid.");

    const balance = roundMoney(Math.max(0, Number(bill.amount_due) - Number(bill.amount_paid)));
    if (balance <= 0) throw new ValidationError("This bill is already fully paid.");
    if (amount > balance) throw new ValidationError("Payment amount exceeds outstanding balance.");

    // Pending submissions already cover part of the balance: do not allow over-submission.
    const { data: pending, error: pendingErr } = await supabase
      .from("customer_payment_submissions")
      .select("id, amount, reference")
      .eq("company_id", companyId)
      .eq("customer_id", customerId)
      .eq("bill_id", billId)
      .in("status", ["pending", "submitted"]);
    if (pendingErr) throw new Error(pendingErr.message);

    if (reference) {
      // A transaction reference must be unique per customer across active submissions (duplicate protection).
      const { data: dupRef, error: dupErr } = await supabase
        .from("customer_payment_submissions")
        .select("id")
        .eq("company_id", companyId)
        .eq("customer_id", customerId)
        .eq("reference", reference)
        .in("status", ["pending", "submitted", "verified"])
        .limit(1);
      if (dupErr) throw new Error(dupErr.message);
      if (dupRef && dupRef.length > 0) {
        throw new ValidationError("A payment submission with this reference already exists.");
      }
    }

    const pendingTotal = roundMoney((pending || []).reduce((sum, p) => sum + Number(p.amount || 0), 0));
    if (pendingTotal > 0 && roundMoney(pendingTotal + amount) > balance) {
      throw new ValidationError(
        "You already have a pending payment submission for this bill that covers the outstanding balance (or the new amount would exceed it). Wait for verification or contact your service provider."
      );
    }

    // Customer submissions NEVER update the bill. They are only recorded as submitted for staff verification.
    const { data, error } = await supabase
      .from("customer_payment_submissions")
      .insert({
        company_id: companyId,
        customer_id: customerId,
        bill_id: billId,
        amount,
        method,
        reference: reference || null,
        notes: notes || null,
        status: "submitted",
        provider: "manual_submission",
      })
      .select("id, bill_id, amount, method, reference, notes, status, provider, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("customer_notifications").insert({
      company_id: companyId,
      customer_id: customerId,
      type: "payment_submitted",
      title: "Payment submitted",
      message: `Your payment of ${amount.toFixed(2)} (ref: ${reference || "none"}) was submitted and is pending verification.`,
      link_href: "/portal/account",
      is_read: false,
    });

    return NextResponse.json(
      {
        submission: data,
        message: "Payment submitted for verification. It will be confirmed by your service provider after verification.",
      },
      { status: 201 }
    );
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to submit payment";
    return NextResponse.json({ error: message }, { status });
  }
}
