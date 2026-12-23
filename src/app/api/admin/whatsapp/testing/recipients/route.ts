import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { addWhatsappTestRecipient } from "@/services/whatsappTestingService";

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      recipientName?: string;
      phoneNumber?: string;
      customerId?: string | null;
      metaAuthorized?: boolean;
      notes?: string | null;
    };

    const recipient = await addWhatsappTestRecipient({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      recipientName: body.recipientName || "",
      phoneNumber: body.phoneNumber || "",
      customerId: body.customerId || null,
      metaAuthorized: Boolean(body.metaAuthorized),
      notes: body.notes || null,
    });

    return NextResponse.json({ ok: true, recipient }, { status: 201 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to add test recipient";
    return NextResponse.json({ error: message }, { status });
  }
}
