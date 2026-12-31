export const MAX_WHATSAPP_TEST_RECIPIENTS = 5;

export interface WhatsappNotificationSpec {
  key:
    | "hello_world"
    | "customer_registration"
    | "collection_request"
    | "collection_schedule_reminder"
    | "collection_completed"
    | "payment_confirmation"
    | "payment_reminder"
    | "collection_rescheduled";
  label: string;
  defaultTemplate: string;
  defaultSampleMessage: string;
}

export const WHATSAPP_NOTIFICATION_SPECS: readonly WhatsappNotificationSpec[] = [
  {
    key: "hello_world",
    label: "Meta Sandbox Test (hello_world)",
    defaultTemplate: "hello_world",
    defaultSampleMessage: "Meta official hello_world test template.",
  },
  {
    key: "customer_registration",
    label: "Customer Registration Confirmation",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "Welcome to invcflow! Your customer account has been registered. Use your Customer ID to access the portal.",
  },
  {
    key: "collection_request",
    label: "Collection Request Confirmation",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "invcflow: Your waste collection request has been received and queued for dispatch.",
  },
  {
    key: "collection_schedule_reminder",
    label: "Collection Schedule Reminder",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "invcflow Reminder: Waste collection is scheduled for your area tomorrow morning. Please place bins outside.",
  },
  {
    key: "collection_completed",
    label: "Collection Completion Notification",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "invcflow: Waste collection in your area has been completed today. Thank you for keeping your community clean.",
  },
  {
    key: "payment_confirmation",
    label: "Payment Confirmation",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "invcflow: Thank you! Your waste collection payment has been verified and recorded on your account.",
  },
  {
    key: "payment_reminder",
    label: "Payment Reminder",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "invcflow Reminder: Your monthly waste collection invoice is due in 5 days.",
  },
  {
    key: "collection_rescheduled",
    label: "Collection Rescheduling Notification",
    defaultTemplate: "hello_world",
    defaultSampleMessage:
      "invcflow Notice: Your scheduled waste collection has been rescheduled. Please check your customer portal for the updated date.",
  },
] as const;

/**
 * Normalizes international phone numbers into E.164 format (+<country><digits>).
 * Supports Zambian numbers (+260...) and other international formats.
 */
export function normalizeInternationalPhone(input: string): string {
  const cleaned = input.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("00")) {
    return `+${cleaned.slice(2)}`;
  }
  if (cleaned.startsWith("+")) {
    return cleaned;
  }
  // If user enters a Zambian local 10-digit number starting with 09/07/05 (e.g., 0971234567)
  if (/^0[579]\d{8}$/.test(cleaned)) {
    return `+260${cleaned.slice(1)}`;
  }
  if (/^\d{8,15}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
}

/**
 * Validates strict E.164 international phone numbers (+ followed by 8–15 digits, first digit 1–9).
 * Explicitly supports Zambian (+260XXXXXXXXX, 12 digits) and international numbers.
 */
export function isValidInternationalPhone(input: string): boolean {
  const normalized = normalizeInternationalPhone(input);
  return /^\+[1-9]\d{7,14}$/.test(normalized);
}
