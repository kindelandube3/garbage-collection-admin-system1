import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { listConversationMessages } from "@/services/whatsappMessages";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
    "support",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const sp = request.nextUrl.searchParams;
    const limit = Math.min(Number(sp.get("limit") || "100"), 200);
    const messages = await listConversationMessages({
      conversationId: id,
      companyId: auth.session.companyId,
      limit,
    });

    return NextResponse.json({ messages }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load messages";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
