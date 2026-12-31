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

export function getWhatsappApiVersion(): string {
  const raw = (process.env.WHATSAPP_API_VERSION || "v21.0").trim();
  return /^v\d+\.\d+$/.test(raw) ? raw : "v21.0";
}

export function getWhatsappConfigStatus() {
  const mode = getWhatsappMode();
  return {
    mode,
    apiVersion: getWhatsappApiVersion(),
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "",
    testPhoneNumber: process.env.WHATSAPP_TEST_PHONE_NUMBER || "",
    hasAccessToken: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
    hasPhoneNumberId: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
    hasBusinessAccountId: Boolean(process.env.WHATSAPP_BUSINESS_ACCOUNT_ID),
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

export interface MetaCloudSendResult {
  ok: boolean;
  status: "submitted" | "failed";
  whatsappMessageId?: string;
  errorCode?: string;
  errorMessage?: string;
  tokenExpired?: boolean;
  unauthorizedRecipient?: boolean;
}

export async function checkMetaCloudConnection(): Promise<{
  connected: boolean;
  displayPhoneNumber: string | null;
  verifiedName: string | null;
  errorCode?: string;
  errorMessage?: string;
  tokenExpired?: boolean;
}> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = getWhatsappApiVersion();

  if (!accessToken || !phoneNumberId) {
    return {
      connected: false,
      displayPhoneNumber: process.env.WHATSAPP_TEST_PHONE_NUMBER || null,
      verifiedName: null,
      errorCode: "MISSING_CREDENTIALS",
      errorMessage:
        "WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are required to connect to Meta WhatsApp Cloud API.",
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      }
    );
    const json = (await res.json()) as {
      display_phone_number?: string;
      verified_name?: string;
      error?: { message?: string; code?: number };
    };
    if (!res.ok) {
      const code = json.error?.code ? String(json.error.code) : String(res.status);
      const tokenExpired = res.status === 401 || code === "190";
      return {
        connected: false,
        displayPhoneNumber: process.env.WHATSAPP_TEST_PHONE_NUMBER || null,
        verifiedName: null,
        errorCode: code,
        errorMessage: tokenExpired
          ? "Temporary Meta access token has expired (code 190). Generate a fresh token in Meta Developer Console."
          : json.error?.message || `Meta Graph API HTTP ${res.status}`,
        tokenExpired,
      };
    }

    return {
      connected: true,
      displayPhoneNumber:
        json.display_phone_number || process.env.WHATSAPP_TEST_PHONE_NUMBER || null,
      verifiedName: json.verified_name || null,
    };
  } catch (err) {
    return {
      connected: false,
      displayPhoneNumber: process.env.WHATSAPP_TEST_PHONE_NUMBER || null,
      verifiedName: null,
      errorCode: "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message : "Network error reaching Meta Graph API.",
    };
  }
}

/**
 * Sends a real WhatsApp Cloud API message (never simulated).
 * Marks accepted requests as `submitted` (not `delivered`) — real delivery statuses
 * (`sent`, `delivered`, `read`, `failed`) arrive via Meta webhooks.
 */
export async function sendMetaCloudMessage(params: {
  to: string;
  sendMode: "template" | "text";
  templateName?: string;
  templateLanguage?: string;
  templateParameters?: string[];
  textBody?: string;
}): Promise<MetaCloudSendResult> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = getWhatsappApiVersion();

  if (!accessToken || !phoneNumberId) {
    return {
      ok: false,
      status: "failed",
      errorCode: "MISSING_CREDENTIALS",
      errorMessage:
        "WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID must be configured in environment variables.",
    };
  }

  const normalizedTo = params.to.trim().replace(/^\+/, "");
  const payload: Record<string, unknown> =
    params.sendMode === "text" && params.textBody?.trim()
      ? {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: normalizedTo,
          type: "text",
          text: { preview_url: false, body: params.textBody.trim() },
        }
      : {
          messaging_product: "whatsapp",
          to: normalizedTo,
          type: "template",
          template: {
            name: (params.templateName || "hello_world").trim(),
            language: { code: (params.templateLanguage || "en_US").trim() },
            ...(params.templateParameters &&
            params.templateParameters.length > 0 &&
            (params.templateName || "hello_world") !== "hello_world"
              ? {
                  components: [
                    {
                      type: "body",
                      parameters: params.templateParameters.map((text) => ({
                        type: "text",
                        text,
                      })),
                    },
                  ],
                }
              : {}),
          },
        };

  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    const json = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number; error_subcode?: number };
    };

    if (!res.ok) {
      const code = json.error?.code ? String(json.error.code) : String(res.status);
      const tokenExpired = res.status === 401 || code === "190";
      const unauthorizedRecipient = code === "131030";
      return {
        ok: false,
        status: "failed",
        errorCode: code,
        errorMessage: tokenExpired
          ? "Meta access token has expired (code 190). Refresh WHATSAPP_ACCESS_TOKEN in your environment variables."
          : unauthorizedRecipient
            ? "Recipient phone number is not in Meta's WhatsApp API allowed test list (code 131030). Add and verify the number in Meta Developer Console."
            : json.error?.message || `Meta Cloud API HTTP ${res.status}`,
        tokenExpired,
        unauthorizedRecipient,
      };
    }

    const wamid = json.messages?.[0]?.id;
    return {
      ok: true,
      status: "submitted",
      whatsappMessageId: wamid || undefined,
    };
  } catch (err) {
    return {
      ok: false,
      status: "failed",
      errorCode: "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message : "Network error calling Meta Cloud API.",
    };
  }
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
