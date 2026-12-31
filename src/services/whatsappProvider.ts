import type { MessageTemplate } from "@/repositories/messageRepository";

export type WhatsappMode = "mock" | "meta_test" | "meta_production";

export interface WhatsappSendInput {
  to: string;
  templateName: MessageTemplate;
  parameters: string[];
}

export interface WhatsappSendResult {
  ok: boolean;
  mode: WhatsappMode;
  providerMessageId?: string;
  errorMessage?: string;
}

export interface WhatsappTextInput {
  to: string;
  body: string;
}

export function getWhatsappMode(): WhatsappMode {
  const raw = (process.env.WHATSAPP_MODE || "mock").trim().toLowerCase();
  if (raw === "meta_production" || raw === "production") return "meta_production";
  // Backward compat: "meta" means sandbox/test-recipient-only.
  if (raw === "meta" || raw === "meta_test" || raw === "test") return "meta_test";
  return "mock";
}

export function getWhatsappConfigStatus() {
  const mode = getWhatsappMode();
  return {
    mode,
    hasAccessToken: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
    hasPhoneNumberId: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
    hasVerifyToken: Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
    hasAppSecret: Boolean(process.env.WHATSAPP_APP_SECRET),
    hasTestRecipient: Boolean(process.env.WHATSAPP_TEST_RECIPIENT_NUMBER),
    productionReady:
      mode === "meta_production" &&
      Boolean(process.env.WHATSAPP_ACCESS_TOKEN) &&
      Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID) &&
      Boolean(process.env.WHATSAPP_VERIFY_TOKEN) &&
      Boolean(process.env.WHATSAPP_APP_SECRET),
  };
}

/**
 * WhatsApp provider abstraction.
 * - mock: no real sends (default).
 * - meta_test: real Meta API but restricted to WHATSAPP_TEST_RECIPIENT_NUMBER only.
 * - meta_production: real Meta API sends to intended recipients (use only when approved/live).
 */
export async function sendWhatsappTemplate(
  input: WhatsappSendInput
): Promise<WhatsappSendResult> {
  const mode = getWhatsappMode();

  if (mode === "mock") {
    return {
      ok: true,
      mode,
      providerMessageId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const allowedTestNumber = (process.env.WHATSAPP_TEST_RECIPIENT_NUMBER || "").trim();
  const to = input.to.trim();

  if (!accessToken || !phoneNumberId) {
    return {
      ok: false,
      mode,
      errorMessage:
        "WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing in environment variables.",
    };
  }

  if (!to) {
    return { ok: false, mode, errorMessage: "Recipient number is missing." };
  }

  // Safety: sandbox/test mode may only send to the configured test recipient.
  if (mode === "meta_test") {
    if (!allowedTestNumber || to !== allowedTestNumber) {
      return {
        ok: false,
        mode,
        errorMessage:
          "Safety block: WHATSAPP_MODE=meta_test only sends to WHATSAPP_TEST_RECIPIENT_NUMBER.",
      };
    }
  }

  try {
    const body: Record<string, unknown> = {
      messaging_product: "whatsapp",
      to: to.replace(/^\+/, ""),
      type: "template",
      template: {
        name: input.templateName,
        language: { code: "en_US" },
        ...(input.parameters.length > 0 && input.templateName !== "hello_world"
          ? {
              components: [
                {
                  type: "body",
                  parameters: input.parameters.map((text) => ({
                    type: "text",
                    text,
                  })),
                },
              ],
            }
          : {}),
      },
    };

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const payload = (await response.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        ok: false,
        mode,
        errorMessage: payload.error?.message || `Meta API HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      mode,
      providerMessageId: payload.messages?.[0]?.id || `meta_${Date.now()}`,
    };
  } catch (error) {
    return {
      ok: false,
      mode,
      errorMessage:
        error instanceof Error ? error.message : "Network error calling Meta API",
    };
  }
}

/**
 * Send a free-form text message via the WhatsApp Cloud API.
 * Works within the 24-hour customer service window after an inbound message.
 * Outside that window, Meta requires a pre-approved template.
 */
export async function sendWhatsappText(
  input: WhatsappTextInput
): Promise<WhatsappSendResult> {
  const mode = getWhatsappMode();

  if (mode === "mock") {
    return {
      ok: true,
      mode,
      providerMessageId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const allowedTestNumber = (process.env.WHATSAPP_TEST_RECIPIENT_NUMBER || "").trim();
  const to = input.to.trim();

  if (!accessToken || !phoneNumberId) {
    return {
      ok: false,
      mode,
      errorMessage:
        "WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing in environment variables.",
    };
  }

  if (!to) {
    return { ok: false, mode, errorMessage: "Recipient number is missing." };
  }

  if (!input.body.trim()) {
    return { ok: false, mode, errorMessage: "Message body is empty." };
  }

  // Safety: sandbox/test mode may only send to the configured test recipient.
  if (mode === "meta_test") {
    if (!allowedTestNumber || to !== allowedTestNumber) {
      return {
        ok: false,
        mode,
        errorMessage:
          "Safety block: WHATSAPP_MODE=meta_test only sends to WHATSAPP_TEST_RECIPIENT_NUMBER.",
      };
    }
  }

  try {
    const body = {
      messaging_product: "whatsapp",
      to: to.replace(/^\+/, ""),
      type: "text",
      text: { body: input.body.trim() },
    };

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );

    const payload = (await response.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        ok: false,
        mode,
        errorMessage: payload.error?.message || `Meta API HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      mode,
      providerMessageId: payload.messages?.[0]?.id || `meta_${Date.now()}`,
    };
  } catch (error) {
    return {
      ok: false,
      mode,
      errorMessage:
        error instanceof Error ? error.message : "Network error calling Meta API",
    };
  }
}
