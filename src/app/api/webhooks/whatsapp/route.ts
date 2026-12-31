import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { handleInboundStopReply } from "@/services/messageService";
import {
  storeInboundMessage,
  updateMessageStatus,
} from "@/services/whatsappMessages";
function verifyMetaSignature(rawBody: string, headerValue: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) return true; // Not configured; allow for mock/dev setups.

  if (!headerValue || !headerValue.startsWith("sha256=")) return false;
  const received = headerValue.slice("sha256=".length);
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");

  // Timing-safe compare when lengths match.
  try {
    const a = Buffer.from(received, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Meta WhatsApp Webhook verification challenge (GET)
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const mode = sp.get("hub.mode");
  const token = sp.get("hub.verify_token");
  const challenge = sp.get("hub.challenge");
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && expectedToken && token === expectedToken) {
    return new NextResponse(challenge || "", { status: 200 });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

/**
 * Inbound WhatsApp webhook handler (POST)
 *
 * Handles:
 *   - Incoming text and media messages (stored, conversation created/updated)
 *   - Message status updates (sent/delivered/read/failed)
 *   - STOP/UNSUBSCRIBE opt-out keywords
 *
 * Always returns 200 to Meta once the payload is accepted, so Meta does not
 * redeliver. Duplicate message IDs are ignored.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256");
    const appSecret = process.env.WHATSAPP_APP_SECRET;
    const isProductionMode = (process.env.WHATSAPP_MODE || "").toLowerCase().includes("production");

    if (isProductionMode && !appSecret) {
      return NextResponse.json(
        { error: "WHATSAPP_APP_SECRET is required when WHATSAPP_MODE=meta_production" },
        { status: 500 }
      );
    }

    if (!verifyMetaSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const body = JSON.parse(rawBody || "{}") as {
      object?: string;
      entry?: Array<{
        id?: string;
        changes?: Array<{
          field?: string;
          value?: {
            messaging_product?: string;
            metadata?: {
              display_phone_number?: string;
              phone_number_id?: string;
            };
            contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
            messages?: Array<{
              id?: string;
              from?: string;
              timestamp?: string;
              type?: string;
              text?: { body?: string };
              [key: string]: unknown;
            }>;
            statuses?: Array<{
              id?: string;
              status?: string;
              timestamp?: string;
              recipient_id?: string;
              [key: string]: unknown;
            }>;
            errors?: Array<{ code?: number; title?: string; message?: string }>;
            [key: string]: unknown;
          };
        }>;
      }>;
    };

    let processedInbound = 0;
    let processedStatuses = 0;
    let skippedDuplicates = 0;

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value;
        if (!value) continue;

        // --- Inbound messages ---
        for (const msg of value.messages || []) {
          const metaMessageId = msg.id;
          const from = msg.from;
          if (!metaMessageId || !from) continue;

          const formattedFrom = from.startsWith("+") ? from : `+${from}`;
          const timestamp = msg.timestamp || new Date().toISOString();

          // Duplicate protection: skip if this Meta message ID was already stored.
          const alreadyStored = await storeInboundMessage({
            companyId: null, // resolved below inside storeInboundMessage via customer lookup
            whatsappMessageId: metaMessageId,
            conversationId: null,
            direction: "inbound",
            messageType: (msg.type as string) || "text",
            textBody: msg.text?.body ?? null,
            mediaUrl:
              (msg as { image?: { id?: string } })?.image?.id ??
              (msg as { document?: { id?: string } })?.document?.id ??
              (msg as { audio?: { id?: string } })?.audio?.id ??
              (msg as { video?: { id?: string } })?.video?.id ??
              null,
            mediaType:
              (msg as { image?: unknown })?.image
                ? "image"
                : (msg as { document?: unknown })?.document
                  ? "document"
                  : (msg as { audio?: unknown })?.audio
                    ? "audio"
                    : (msg as { video?: unknown })?.video
                      ? "video"
                      : (msg as { contacts?: unknown })?.contacts
                        ? "contacts"
                        : (msg as { location?: unknown })?.location
                          ? "location"
                          : (msg as { interactive?: unknown })?.interactive
                            ? "interactive"
                            : "text",
            timestamp,
            from: formattedFrom,
            contactName:
              value.contacts?.[0]?.profile?.name ?? null,
          });

          if (alreadyStored) {
            skippedDuplicates += 1;
          } else {
            processedInbound += 1;

            // STOP / UNSUBSCRIBE opt-out handling for text messages.
            if (msg.type === "text" && msg.text?.body) {
              await handleInboundStopReply(formattedFrom, msg.text.body);
              // Opt-out is recorded inside handleInboundStopReply; no further action needed here.
            }
          }
        }

        // --- Message status updates (delivery/read/etc.) ---
        for (const status of value.statuses || []) {
          const statusMsgId = status.id;
          const statusValue = status.status;
          if (!statusMsgId || !statusValue) continue;

          await updateMessageStatus(statusMsgId, statusValue);
          processedStatuses += 1;
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        processedInbound,
        processedStatuses,
        skippedDuplicates,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Webhook processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
