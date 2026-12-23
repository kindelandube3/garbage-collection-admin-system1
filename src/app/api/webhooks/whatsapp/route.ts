import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { handleInboundStopReply } from "@/services/messageService";
import {
  type MetaWebhookStatusItem,
  processMetaDeliveryStatuses,
} from "@/services/whatsappTestingService";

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
 * Inbound WhatsApp webhook handler (STOP opt-out enforcement)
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
      from?: string;
      text?: string;
      entry?: Array<{
        changes?: Array<{
          value?: {
            messages?: Array<{ from?: string; text?: { body?: string } }>;
            statuses?: MetaWebhookStatusItem[];
          };
        }>;
      }>;
    };

    const incoming: Array<{ from: string; text: string }> = [];
    const statuses: MetaWebhookStatusItem[] = [];

    if (body.from && body.text) {
      incoming.push({ from: body.from, text: body.text });
    }

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        for (const msg of change.value?.messages || []) {
          if (msg.from && msg.text?.body) {
            const formatted = msg.from.startsWith("+")
              ? msg.from
              : `+${msg.from}`;
            incoming.push({ from: formatted, text: msg.text.body });
          }
        }
        for (const st of change.value?.statuses || []) {
          statuses.push(st);
        }
      }
    }

    let optedOutCount = 0;
    for (const item of incoming) {
      const res = await handleInboundStopReply(item.from, item.text);
      if (res.optedOut) optedOutCount += res.updatedCustomers;
    }

    const statusResult =
      statuses.length > 0
        ? await processMetaDeliveryStatuses(statuses)
        : { processed: 0, duplicatesSkipped: 0 };

    return NextResponse.json(
      {
        ok: true,
        optedOutCount,
        statusesProcessed: statusResult.processed,
        duplicateStatusesSkipped: statusResult.duplicatesSkipped,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Webhook processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
