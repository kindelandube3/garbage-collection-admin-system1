import { NextRequest, NextResponse } from "next/server";
import { normalizeWhatsappNumber } from "@/lib/billingMath";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import {
  createComplaint,
  createRequest,
} from "@/repositories/enterpriseRepository";
import { getCustomerStatement } from "@/services/customerService";

/**
 * Customer Portal API (strictly isolated to a single matched customer record;
 * never exposes staff data, internal tables, or other customers).
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "lookup" | "request" | "complaint";
      whatsappNumber?: string;
      category?: string;
      requestedDate?: string;
      description?: string;
    };

    const phone = normalizeWhatsappNumber(body.whatsappNumber || "");
    if (!phone) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp number with country code." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data: customer, error } = await supabase
      .from("customers")
      .select(
        "id, company_id, area_id, full_name, whatsapp_number, address, is_active, areas(name, collection_day), plans(name, monthly_rate)"
      )
      .eq("whatsapp_number", phone)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!customer) {
      return NextResponse.json(
        { error: "No KINVCFLOW account found for that phone number." },
        { status: 404 }
      );
    }

    const companyId = customer.company_id as string;
    const customerId = customer.id as string;

    if (body.action === "request") {
      const created = await createRequest(companyId, {
        customer_id: customerId,
        customer_name: customer.full_name as string,
        area_id: customer.area_id as string,
        address: customer.address as string,
        category: body.category || "extra_pickup",
        requested_date:
          body.requestedDate || new Date().toISOString().slice(0, 10),
        notes: body.description,
      });
      return NextResponse.json({ request: created }, { status: 201 });
    }

    if (body.action === "complaint") {
      const created = await createComplaint(companyId, {
        customer_id: customerId,
        customer_name: customer.full_name as string,
        category: body.category || "missed_collection",
        description: body.description || "Customer submitted service feedback.",
      });
      return NextResponse.json({ complaint: created }, { status: 201 });
    }

    const statement = await getCustomerStatement(companyId, customerId);
    const area = customer.areas as unknown as {
      name?: string;
      collection_day?: string;
    } | null;

    return NextResponse.json(
      {
        account: {
          fullName: customer.full_name,
          whatsappNumber: customer.whatsapp_number,
          address: customer.address,
          areaName: area?.name || "",
          collectionDay: area?.collection_day || "",
          isActive: customer.is_active,
        },
        totals: statement.totals,
        recentBills: statement.bills.slice(0, 6),
        recentPayments: statement.payments.slice(0, 6),
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Portal request failed" },
      { status: 400 }
    );
  }
}
