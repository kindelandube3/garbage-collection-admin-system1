import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { recordBillPayment } from "@/services/billingService";
import { ValidationError } from "@/services/areaService";
import { recordAuditSafe } from "@/services/auditService";

const VERIFY_METHODS = ["cash", "mobile_money", "bank"] as const;
type VerifyMethod = (typeof VERIFY_METHODS)[number];

function resolveVerifyMethod(requested: unknown, submitted: unknown): VerifyMethod {
  if (typeof requested === "string" && (VERIFY_METHODS as readonly string[]).includes(requested)) {
    return requested as VerifyMethod;
  }
  if (typeof submitted === "string" && (VERIFY_METHODS as readonly string[]).includes(submitted)) {
    return submitted as VerifyMethod;
  }
  return "cash";
}

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "finance"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("customer_payment_submissions")
      .select("*, customers(full_name, customer_number, whatsapp_number), bills(billing_month, amount_due, amount_paid, status)")
      .eq("company_id", auth.session.companyId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return NextResponse.json({ submissions: data || [] }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load submissions";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin", "finance"]);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = (await request.json()) as {
      id?: string;
      action?: "verify" | "reject";
      note?: string;
      method?: string;
    };
    const id = String(body.id || "");
    const action = body.action;
    if (!id || (action !== "verify" && action !== "reject")) {
      throw new ValidationError("id and action (verify|reject) are required.");
    }

    const supabase = getSupabaseServerClient();
    const companyId = auth.session.companyId;
    const { data: sub, error: subErr } = await supabase
      .from("customer_payment_submissions")
      .select("*")
      .eq("company_id", companyId)
      .eq("id", id)
      .maybeSingle();
    if (subErr) throw new Error(subErr.message);
    if (!sub) throw new ValidationError("Submission not found.");
    if (sub.status === "verified" || sub.status === "rejected") {
      throw new ValidationError("This submission has already been processed.");
    }

    if (action === "reject") {
      // Atomic claim: only one request can move a pending submission to rejected.
      const { data, error } = await supabase
        .from("customer_payment_submissions")
        .update({ status: "rejected", updated_at: new Date().toISOString() })
        .eq("company_id", companyId)
        .eq("id", id)
        .in("status", ["pending", "submitted"])
        .select("*")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new ValidationError("This submission has already been processed.");

      await supabase.from("customer_notifications").insert({
        company_id: companyId,
        customer_id: sub.customer_id,
        type: "payment_rejected",
        title: "Payment submission rejected",
        message: `Your payment submission of ${Number(sub.amount).toFixed(2)} was not verified. ${body.note ? `Note: ${body.note}` : "Please contact your service provider."}`,
        link_href: "/portal/account",
        is_read: false,
      });

      await recordAuditSafe({
        companyId,
        actorUserId: auth.session.userId,
        action: "customer_portal.payment_submission_rejected",
        entityType: "customer_payment_submission",
        entityId: id,
        metadata: { customerId: sub.customer_id, billId: sub.bill_id, amount: sub.amount },
      });

      return NextResponse.json({ submission: data }, { status: 200 });
    }

    // Verify: atomically claim the submission first so concurrent verifications cannot double-record.
    const previousStatus = String(sub.status);
    const { data: claimed, error: claimErr } = await supabase
      .from("customer_payment_submissions")
      .update({
        status: "verified",
        verified_at: new Date().toISOString(),
        verified_by_user_id: auth.session.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("company_id", companyId)
      .eq("id", id)
      .in("status", ["pending", "submitted"])
      .select("*")
      .maybeSingle();
    if (claimErr) throw new Error(claimErr.message);
    if (!claimed) throw new ValidationError("This submission has already been processed.");

    let result: Awaited<ReturnType<typeof recordBillPayment>>;
    try {
      // Record the real payment using the existing billing service (server-side, authorized staff only).
      result = await recordBillPayment({
        companyId,
        userId: auth.session.userId,
        billId: String(sub.bill_id),
        amount: Number(sub.amount),
        method: resolveVerifyMethod(body.method, sub.method),
        reference: sub.reference ? String(sub.reference) : `PORTAL-${String(sub.id).slice(0, 8)}`,
      });
    } catch (paymentError) {
      // Roll back the claim if the payment could not be recorded (e.g. bill already settled).
      await supabase
        .from("customer_payment_submissions")
        .update({
          status: previousStatus,
          verified_at: null,
          verified_by_user_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("company_id", companyId)
        .eq("id", id);
      throw paymentError;
    }

    const paymentId = (result.payment as { id?: string }).id ?? null;
    const { data, error } = await supabase
      .from("customer_payment_submissions")
      .update({ recorded_payment_id: paymentId, updated_at: new Date().toISOString() })
      .eq("company_id", companyId)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("customer_notifications").insert({
      company_id: companyId,
      customer_id: sub.customer_id,
      type: "payment_verified",
      title: "Payment confirmed",
      message: `Your payment of ${Number(sub.amount).toFixed(2)} has been verified and applied to your bill.`,
      link_href: "/portal/account",
      is_read: false,
    });

    await recordAuditSafe({
      companyId,
      actorUserId: auth.session.userId,
      action: "customer_portal.payment_submission_verified",
      entityType: "customer_payment_submission",
      entityId: id,
      metadata: {
        customerId: sub.customer_id,
        billId: sub.bill_id,
        amount: sub.amount,
        paymentId,
      },
    });

    return NextResponse.json({ submission: data, payment: result.payment }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to process submission";
    return NextResponse.json({ error: message }, { status });
  }
}
