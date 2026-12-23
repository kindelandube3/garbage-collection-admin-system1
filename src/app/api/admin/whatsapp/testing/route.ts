import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { getWhatsappTestingDashboard } from "@/services/whatsappTestingService";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const dashboard = await getWhatsappTestingDashboard(auth.session.companyId);
    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load WhatsApp testing dashboard";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
