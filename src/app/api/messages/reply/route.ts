import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/requireApiSession";
import { sendWhatsappText } from "@/services/whatsappProvider";
import { storeOutboundMessage } from "@/services/whatsappMessages";

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, [
    "admin",
    "finance",
    "operations",
    "support",
    "supervisor",
  ]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      conversationId?: string;
      customerId?: string;
      to?: string;
      body?: string;
    };

    const { conversationId, to, body: messageBody } = body;

    if (!messageBody || !messageBody.trim()) {
      return NextResponse.json(
        { error: "Message body is required." },
        { status: 400 }
      );
    }

    if (!to || !to.trim()) {
      return NextResponse.json(
        { error: "Recipient number is required." },
        { status: 400 }
      );
    }

    const recipient = to.trim().startsWith("+") ? to.trim() : `+${to.trim()}`;
    const text = messageBody.trim();

    // Send via WhatsApp provider (mock or Meta).
    const sendResult = await sendWhatsappText({ to: recipient, body: text });

    if (!sendResult.ok) {
      // Store as failed so it's visible in the conversation thread.
      if (conversationId) {
        await storeOutboundMessage({
          companyId: auth.session.companyId,
          conversationId,
          to: recipient,
          body: text,
          providerMessageId: null,
        }).catch(() => {
          // Ignore store failure; the send already failed.
        });
      }
      return NextResponse.json(
        { error: sendResult.errorMessage || "Failed to send message." },
        { status: 502 }
      );
    }

    // Store the outbound message record.
    let resolvedConversationId = conversationId;
    if (!resolvedConversationId) {
      // Create/lookup a conversation for this number.
      const { ensureConversation } = await import("@/services/whatsappMessages");
      resolvedConversationId = await ensureConversation({
        companyId: auth.session.companyId,
        whatsappNumber: recipient,
        displayName: null,
      });
    }

    if (resolvedConversationId) {
      await storeOutboundMessage({
        companyId: auth.session.companyId,
        conversationId: resolvedConversationId,
        to: recipient,
        body: text,
        providerMessageId: sendResult.providerMessageId ?? null,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        messageId: resolvedConversationId,
        providerMessageId: sendResult.providerMessageId ?? null,
        mode: sendResult.mode,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to send reply";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
