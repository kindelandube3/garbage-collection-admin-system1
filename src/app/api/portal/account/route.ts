import { NextRequest, NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/auth/requireCustomerSession";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { getCustomerStatement } from "@/services/customerService";

export async function GET(request: NextRequest) {
  const auth = await requireCustomerSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { companyId, customerId, customerNumber } = auth.session;

  try {
    const supabase = getSupabaseServerClient();
    const { data: customer, error } = await supabase
      .from("customers")
      .select("id, company_id, area_id, plan_id, full_name, billing_name, whatsapp_number, address, email, avatar_url, auth_provider, service_status, category, collection_frequency, is_active, customer_number, created_at, areas(name, collection_day), plans(name, monthly_rate)")
      .eq("company_id", companyId)
      .eq("id", customerId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!customer) return NextResponse.json({ error: "Customer record not found." }, { status: 404 });

    const area = customer.areas as unknown as { name?: string; collection_day?: string } | null;
    const plan = customer.plans as unknown as { name?: string; monthly_rate?: number } | null;
    const areaId = (customer.area_id as string | null) ?? null;

    const emptyList = Promise.resolve({ data: [] as unknown[], error: null });
    const [statement, schedulesRes, driversRes, assignmentsRes, complaintsRes, requestsRes, notificationsRes, submissionsRes, accountRes] = await Promise.all([
      getCustomerStatement(companyId, customerId),
      areaId
        ? supabase.from("collection_schedules").select("id, title, collection_day, recurrence, start_time, estimated_duration_mins, is_active, vehicle_id, driver_id, vehicles(registration_number, vehicle_name), drivers(full_name)").eq("company_id", companyId).eq("area_id", areaId).eq("is_active", true).order("collection_day", { ascending: true })
        : emptyList,
      areaId
        ? supabase.from("drivers").select("id, full_name, role_type, assigned_vehicle_id, assigned_area_id, vehicles(registration_number, vehicle_name), areas(name)").eq("company_id", companyId).eq("assigned_area_id", areaId).in("status", ["available", "assigned", "on_leave"]).order("full_name")
        : emptyList,
      areaId
        ? supabase.from("collection_assignments").select("id, reference_code, scheduled_date, status, completed_at, waste_collected_kg, vehicles(registration_number, vehicle_name), drivers(full_name)").eq("company_id", companyId).eq("area_id", areaId).gte("scheduled_date", new Date(Date.now() - 14*24*60*60*1000).toISOString().slice(0,10)).order("scheduled_date", { ascending: false }).limit(20)
        : emptyList,
      supabase.from("complaints").select("id, reference_code, category, priority, description, status, customer_visible_response, resolution_notes, created_at, updated_at, resolved_at").eq("company_id", companyId).eq("customer_id", customerId).order("created_at", { ascending: false }).limit(50),
      supabase.from("collection_requests").select("id, reference_code, category, priority, requested_date, status, notes, customer_visible_response, created_at, updated_at").eq("company_id", companyId).eq("customer_id", customerId).order("created_at", { ascending: false }).limit(50),
      supabase.from("customer_notifications").select("id, type, title, message, link_href, is_read, created_at").eq("company_id", companyId).eq("customer_id", customerId).order("created_at", { ascending: false }).limit(50),
      supabase.from("customer_payment_submissions").select("id, bill_id, amount, method, reference, notes, status, provider_transaction_id, created_at, updated_at").eq("company_id", companyId).eq("customer_id", customerId).order("created_at", { ascending: false }).limit(50),
      supabase.from("customer_portal_accounts").select("customer_number, is_active, is_activated, auth_provider, avatar_url, activated_at, last_login_at").eq("company_id", companyId).eq("customer_id", customerId).maybeSingle(),
    ]);

    type ScheduleRow = { id: string; title: string; collection_day: string; recurrence: string; start_time: string; estimated_duration_mins: number; vehicles: { registration_number?: string; vehicle_name?: string } | null; drivers: { full_name?: string } | null };
    type DriverRow = { id: string; full_name: string; role_type: string; areas: { name?: string } | null; vehicles: { registration_number?: string; vehicle_name?: string } | null };
    type AssignmentRow = { id: string; reference_code: string; scheduled_date: string; status: string; completed_at: string | null; vehicles: { registration_number?: string } | null; drivers: { full_name?: string } | null };

    const schedules = ((schedulesRes.data || []) as unknown as ScheduleRow[]).map((s) => ({
      id: s.id,
      title: s.title,
      collection_day: s.collection_day,
      recurrence: s.recurrence,
      start_time: s.start_time,
      estimated_duration_mins: s.estimated_duration_mins,
      vehicle_label: s.vehicles?.registration_number || "Unassigned",
      vehicle_name: s.vehicles?.vehicle_name || "",
      driver_name: s.drivers?.full_name || "Unassigned",
    }));

    const drivers = ((driversRes.data || []) as unknown as DriverRow[]).map((d) => ({
      id: d.id,
      full_name: d.full_name,
      role_type: d.role_type,
      area_name: d.areas?.name || area?.name || "",
      vehicle_label: d.vehicles?.registration_number || "Unassigned",
      vehicle_name: d.vehicles?.vehicle_name || "",
    }));

    const recentCollections = ((assignmentsRes.data || []) as unknown as AssignmentRow[]).map((a) => ({
      id: a.id,
      reference_code: a.reference_code,
      scheduled_date: a.scheduled_date,
      status: a.status,
      completed_at: a.completed_at,
      vehicle_label: a.vehicles?.registration_number || "",
      driver_name: a.drivers?.full_name || "",
    }));

    // Next collection day (simple: next matching weekday)
    const dayNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const today = new Date();
    const collectionDay = area?.collection_day || "";
    let nextCollectionDate: string | null = null;
    const targetDow = dayNames.indexOf(collectionDay);
    if (targetDow >= 0) {
      const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
      const currentDow = d.getUTCDay();
      let delta = (targetDow - currentDow + 7) % 7;
      if (delta === 0) delta = 0; // today
      d.setUTCDate(d.getUTCDate() + delta);
      nextCollectionDate = d.toISOString().slice(0,10);
    }

    return NextResponse.json({
      account: {
        fullName: customer.full_name,
        billingName: (customer as { billing_name?: string | null }).billing_name || customer.full_name,
        customerNumber: customerNumber || customer.customer_number || auth.session.customerNumber,
        whatsappNumber: customer.whatsapp_number || "",
        email: customer.email || "",
        avatarUrl:
          (customer as { avatar_url?: string | null }).avatar_url ||
          (accountRes.data as { avatar_url?: string | null } | null)?.avatar_url ||
          null,
        authProvider:
          (accountRes.data as { auth_provider?: string | null } | null)?.auth_provider ||
          (customer as { auth_provider?: string | null }).auth_provider ||
          "credentials",
        serviceStatus:
          (customer as { service_status?: string | null }).service_status ||
          (plan?.name ? "active" : "pending_activation"),
        address: customer.address || "",
        category: customer.category || "residential",
        collectionFrequency: customer.collection_frequency || "weekly",
        areaName: area?.name || "",
        collectionDay: collectionDay,
        planName: plan?.name || "",
        monthlyRate: Number(plan?.monthly_rate || 0),
        isActive: Boolean(customer.is_active),
        createdAt: (customer as { created_at?: string | null }).created_at || null,
        portal: accountRes.data || null,
      },
      totals: statement.totals,
      bills: statement.bills,
      payments: statement.payments,
      paymentSubmissions: submissionsRes.data || [],
      schedules,
      nextCollectionDate,
      drivers,
      recentCollections,
      complaints: complaintsRes.data || [],
      requests: requestsRes.data || [],
      notifications: notificationsRes.data || [],
    }, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to load portal data" }, { status: 500 });
  }
}
