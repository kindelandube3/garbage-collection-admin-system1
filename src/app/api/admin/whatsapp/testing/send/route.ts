import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { ValidationError } from "@/services/areaService";
import { sendTestingWhatsappMessage } from "@/services/whatsappTestingService";

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, ["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      recipientId?: string;
      notificationType?: string;
      sendMode?: "template" | "text";
      templateName?: string;
      customMessage?: string;
    };

    if (!body.recipientId) {
      throw new ValidationError("Select one of your registered test recipients.");
    }

    const result = await sendTestingWhatsappMessage({
      companyId: auth.session.companyId,
      actorUserId: auth.session.userId,
      recipientId: body.recipientId,
      notificationType: body.notificationType || "hello_world",
      sendMode: body.sendMode === "text" ? "text" : "template",
      templateName: body.templateName,
      customMessage: body.customMessage,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 422 });
  } catch (error) {
    const status = error instanceof ValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Failed to send test WhatsApp message";
    return NextResponse.json({ error: message }, { status });
  }
}
