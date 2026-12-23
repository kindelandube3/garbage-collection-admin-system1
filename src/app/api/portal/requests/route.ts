import { NextRequest, NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { createComplaint, createRequest } from "@/repositories/enterpriseRepository";
import { ValidationError } from "@/services/areaService";

const COMPLAINT_CATEGORIES = ["missed_collection", "billing_dispute", "damaged_bin", "service_delay", "other"];
const REQUEST_CATEGORIES = ["extra_pickup", "bulk_waste", "missed_followup", "recycling", "commercial_bin", "other"];
const PRIORITIES = ["low", "normal", "high", "urgent"];

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export async function POST(request: NextRequest) {
  const auth = await requireCustomerSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { companyId, customerId } = auth.session;
  try {
    const body = (await request.json()) as {
      type?: "request" | "complaint";
      category?: string;
      description?: string;
      requestedDate?: string;
      priority?: string;
    };
    const type = body.type === "complaint" ? "complaint" : "request";
    const description = String(body.description || "").trim().slice(0, 2000);
    if (description.length < 5) throw new ValidationError("Please provide details (at least 5 characters).");

    const priority = PRIORITIES.includes(String(body.priority || "")) ? String(body.priority) : "normal";

    const supabase = getSupabaseServerClient();
    const { data: customer } = await supabase
      .from("customers")
      .select("id, full_name, area_id, address, is_active")
      .eq("company_id", companyId)
      .eq("id", customerId)
      .maybeSingle();
    if (!customer) throw new ValidationError("Customer record not found.");
    if (!customer.is_active) throw new ValidationError("This customer account is inactive. Contact your service provider.");

    if (type === "complaint") {
      const category = COMPLAINT_CATEGORIES.includes(String(body.category || ""))
        ? String(body.category)
        : "missed_collection";
      const created = await createComplaint(companyId, {
        customer_id: customerId,
        customer_name: customer.full_name as string,
        category,
        priority,
        description,
      });
      return NextResponse.json({ complaint: created }, { status: 201 });
    }

    const category = REQUEST_CATEGORIES.includes(String(body.category || ""))
      ? String(body.category)
      : "extra_pickup";
    const today = new Date().toISOString().slice(0, 10);
    const requestedDate = isValidIsoDate(String(body.requestedDate || "")) ? String(body.requestedDate) : today;
    const created = await createRequest(companyId, {
      customer_id: customerId,
      customer_name: customer.full_name as string,
      area_id: (customer.area_id as string) || null,
      address: (customer.address as string) || "",
      category,
      priority,
      requested_date: requestedDate,
      notes: description,
    });
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to submit";
    return NextResponse.json({ error: message }, { status });
  }
}
