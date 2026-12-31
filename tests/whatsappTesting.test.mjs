import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readSrc(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

// Mirror of normalizeInternationalPhone / isValidInternationalPhone logic from src/lib/whatsapp/phoneValidation.ts
function normalizeInternationalPhone(input) {
  const cleaned = input.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("00")) {
    return `+${cleaned.slice(2)}`;
  }
  if (cleaned.startsWith("+")) {
    return cleaned;
  }
  if (/^0[579]\d{8}$/.test(cleaned)) {
    return `+260${cleaned.slice(1)}`;
  }
  if (/^\d{8,15}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
}

function isValidInternationalPhone(input) {
  const normalized = normalizeInternationalPhone(input);
  return /^\+[1-9]\d{7,14}$/.test(normalized);
}

describe("WhatsApp Five-Recipient Testing Mode — Phone Validation & Specs", () => {
  it("normalizes Zambian and international phone numbers to E.164", () => {
    assert.equal(normalizeInternationalPhone("+260 97 123 4567"), "+260971234567");
    assert.equal(normalizeInternationalPhone("0971234567"), "+260971234567");
    assert.equal(normalizeInternationalPhone("0761234567"), "+260761234567");
    assert.equal(normalizeInternationalPhone("00260971234567"), "+260971234567");
    assert.equal(normalizeInternationalPhone("+1 (415) 555-2671"), "+14155552671");
    assert.equal(normalizeInternationalPhone("+44 7700 900077"), "+447700900077");
  });

  it("rejects invalid phone numbers", () => {
    assert.equal(isValidInternationalPhone(""), false);
    assert.equal(isValidInternationalPhone("12345"), false);
    assert.equal(isValidInternationalPhone("not-a-phone"), false);
    assert.equal(isValidInternationalPhone("+0123456789"), false);
    assert.equal(isValidInternationalPhone("+260971234567"), true);
    assert.equal(isValidInternationalPhone("0971234567"), true);
  });

  it("enforces MAX_WHATSAPP_TEST_RECIPIENTS = 5 and defines all 7 notifications + hello_world", () => {
    const src = readSrc("src/lib/whatsapp/phoneValidation.ts");
    assert.match(src, /export const MAX_WHATSAPP_TEST_RECIPIENTS = 5;/);

    const requiredKeys = [
      "hello_world",
      "customer_registration",
      "collection_request",
      "collection_schedule_reminder",
      "collection_completed",
      "payment_confirmation",
      "payment_reminder",
      "collection_rescheduled",
    ];
    for (const key of requiredKeys) {
      assert.ok(
        src.includes(`key: "${key}"`),
        `Missing notification spec key: ${key}`,
      );
    }
  });
});

describe("WhatsApp Five-Recipient Testing Mode — Security, RBAC & Meta Cloud API", () => {
  it("guards all 4 admin WhatsApp testing API routes with admin-only requireApiSession", () => {
    const routes = [
      "src/app/api/admin/whatsapp/testing/route.ts",
      "src/app/api/admin/whatsapp/testing/recipients/route.ts",
      "src/app/api/admin/whatsapp/testing/recipients/[id]/route.ts",
      "src/app/api/admin/whatsapp/testing/send/route.ts",
    ];
    for (const route of routes) {
      const content = readSrc(route);
      assert.match(
        content,
        /requireApiSession\(request,\s*\["admin"\]\)/,
        `${route} must require admin session`,
      );
    }
  });

  it("enforces the 5-recipient limit and blocks unregistered recipients in whatsappTestingService", () => {
    const svc = readSrc("src/services/whatsappTestingService.ts");
    assert.match(svc, /MAX_WHATSAPP_TEST_RECIPIENTS/);
    assert.match(svc, /existing\.length >= MAX_WHATSAPP_TEST_RECIPIENTS/);
    assert.match(svc, /isValidInternationalPhone/);
    assert.match(
      svc,
      /Testing mode only permits sending to your 5 registered test recipients/,
    );
    assert.match(svc, /maxRecipients:\s*MAX_WHATSAPP_TEST_RECIPIENTS/);
    assert.match(svc, /mode:\s*"testing"/);
  });

  it("handles Meta token expiry (190/401), unauthorized recipient (131030), and never fakes delivered status", () => {
    const provider = readSrc("src/services/whatsappProvider.ts");
    assert.match(provider, /code === "190"/);
    assert.match(provider, /code === "131030"/);
    assert.match(provider, /status:\s*"submitted"/);
    assert.doesNotMatch(
      provider,
      /status:\s*"delivered"/,
      "sendMetaCloudMessage must return 'submitted' on HTTP 200, never fake 'delivered'",
    );
  });

  it("never exposes WHATSAPP_ACCESS_TOKEN or secret env vars in frontend components", () => {
    const panel = readSrc("src/components/admin/WhatsappTestingPanel.tsx");
    assert.doesNotMatch(panel, /WHATSAPP_ACCESS_TOKEN/);
    assert.doesNotMatch(panel, /SUPABASE_SERVICE_ROLE_KEY/);
    assert.match(panel, /TESTING MODE/);
    assert.match(panel, /Send Test WhatsApp Message/);

    const adminPage = readSrc("src/app/admin/page.tsx");
    assert.match(adminPage, /WhatsappTestingPanel/);
  });

  it("processes Meta delivery webhooks with duplicate event deduplication", () => {
    const webhook = readSrc("src/app/api/webhooks/whatsapp/route.ts");
    assert.match(webhook, /processMetaDeliveryStatuses/);

    const repo = readSrc("src/repositories/whatsappTestingRepository.ts");
    assert.match(repo, /whatsapp_webhook_events/);
    assert.match(repo, /recordWebhookEventOnce/);
    assert.match(repo, /updateMessageDeliveryStatusByWamid/);
  });

  it("enables RLS on all 3 WhatsApp testing tables in migration 0008", () => {
    const sql = readSrc("supabase/migrations/0008_whatsapp_testing_mode.sql");
    assert.match(sql, /CREATE TABLE IF NOT EXISTS (public\.)?whatsapp_test_recipients/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS (public\.)?whatsapp_test_messages/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS (public\.)?whatsapp_webhook_events/);
    assert.match(
      sql,
      /ALTER TABLE (public\.)?whatsapp_test_recipients ENABLE ROW LEVEL SECURITY/,
    );
    assert.match(
      sql,
      /ALTER TABLE (public\.)?whatsapp_test_messages ENABLE ROW LEVEL SECURITY/,
    );
    assert.match(
      sql,
      /ALTER TABLE (public\.)?whatsapp_webhook_events ENABLE ROW LEVEL SECURITY/,
    );
  });
});
