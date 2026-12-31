import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { listConversations } from "@/services/whatsappMessages";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
    "support",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sp = request.nextUrl.searchParams;
    const limit = Math.min(Number(sp.get("limit") || "50"), 100);
    const conversations = await listConversations({
      companyId: auth.session.companyId,
      limit,
    });

    return NextResponse.json({ conversations }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load conversations";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
