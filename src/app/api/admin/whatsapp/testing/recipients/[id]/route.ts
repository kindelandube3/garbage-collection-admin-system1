import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import {
  editWhatsappTestRecipient,
  removeWhatsappTestRecipient,
} from "@/services/whatsappTestingService";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      recipientName?: string;
      phoneNumber?: string;
      metaAuthorized?: boolean;
      verificationStatus?: "pending" | "verified" | "unauthorized";
      notes?: string | null;
    };

    const recipient = await editWhatsappTestRecipient({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      recipientId: id,
      recipientName: body.recipientName,
      phoneNumber: body.phoneNumber,
      metaAuthorized: body.metaAuthorized,
      verificationStatus: body.verificationStatus,
      notes: body.notes,
    });

    return NextResponse.json({ ok: true, recipient }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to update recipient";
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    await removeWhatsappTestRecipient({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      recipientId: id,
    });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to remove recipient";
    return NextResponse.json({ error: message }, { status });
  }
}
